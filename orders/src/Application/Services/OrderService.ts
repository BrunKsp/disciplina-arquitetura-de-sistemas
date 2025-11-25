import { IPaymentApi } from "../../External/apiPayments";
import { IProductApi } from "../../External/apiProducts";
import { getKafkaProducerSafe } from "../../External/Kafka";
import {
  FullOrder,
  IOrderRepository,
} from "../../Infrastructure/Interfaces/IorderRepository";
import { CreateOrderDTO, UpdateOrderStatusDTO } from "../Dtos/OrdersDto";
import { IOrderService } from "../Interfaces/IOrdersService";
import { ProductItem } from "@prisma/client";

export class OrderService implements IOrderService {
  constructor(
    private orderRepo: IOrderRepository,
    private paymentServiceApi: IPaymentApi,
    private productsServiceApi: IProductApi
    // Removido kafkaProducerService - agora usa singleton
  ) {}

  async create(dto: CreateOrderDTO): Promise<FullOrder> {
    if (!dto.clientId) throw new Error("ID do cliente é obrigatório.");
    if (!Array.isArray(dto.products) || dto.products.length === 0) {
      throw new Error("O pedido precisa de produtos.");
    }

    // 1) Normaliza e valida quantidades
    const qtyById = new Map<string, number>();
    for (const [i, p] of dto.products.entries()) {
      if (!p.productId)
        throw new Error(`Produto[${i}]: productId obrigatório.`);
      const q = Number(p.quantity);
      if (!Number.isFinite(q) || q <= 0)
        throw new Error(`Produto[${i}]: quantity inválido.`);
      qtyById.set(p.productId, (qtyById.get(p.productId) ?? 0) + q);
    }

    // 2) Busca produtos
    const uniqueIds = [...qtyById.keys()];
    const productsFromService = await this.productsServiceApi.findManyByIds(
      uniqueIds
    );

    if (productsFromService.length !== uniqueIds.length) {
      throw new Error("Um ou mais produtos não foram encontrados.");
    }

    // 3) Monta items e calcula total
    const productItems: ProductItem[] = productsFromService.map((sp) => {
      const quantity = qtyById.get(sp.id)!;
      const unitPrice = Number(sp.price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new Error(`Preço inválido para o produto ${sp.id}.`);
      }
      return {
        productId: sp.id,
        productName: sp.name,
        unitPrice,
        quantity,
      };
    });

    const total = productItems.reduce(
      (sum, it) => sum + it.unitPrice * it.quantity,
      0
    );

    // 4) Cria pedido
    const createdOrder = await this.orderRepo.create(dto, total, productItems);

    // 5) Publica evento no Kafka (fire-and-forget com fallback)
    const kafkaProducer = getKafkaProducerSafe();
    
    if (kafkaProducer) {
      try {
        await kafkaProducer.publishPaymentCreated(
          createdOrder.id,
          dto.clientId,
          total,
          dto.typePaymentIds,
          productItems.map(item => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          }))
        );
        console.log('✓ Evento Kafka publicado para order:', createdOrder.id);
      } catch (kafkaError) {
        console.error('❌ Erro ao publicar no Kafka:', kafkaError);
        // Não falha a operação - continua sem Kafka
      }
    } else {
      console.warn('⚠️ Kafka não disponível. Evento não será publicado para order:', createdOrder.id);
      // Aqui você poderia implementar:
      // - Fila de retry local
      // - Salvar em banco para processar depois
      // - Chamar payment-service via HTTP como fallback
    }

    return createdOrder;
  }

  async findById(id: string): Promise<FullOrder | null> {
    return this.orderRepo.findById(id);
  }

  async findByClient(clientId: string): Promise<FullOrder[]> {
    return this.orderRepo.findByClientId(clientId);
  }

  async updateStatus(
    id: string,
    dto: UpdateOrderStatusDTO
  ): Promise<FullOrder> {
    const order = await this.orderRepo.findById(id);
    if (!order) throw new Error("Pedido não encontrado.");

    const updatedOrder = await this.orderRepo.updateStatus(id, dto.status);
    if (!updatedOrder)
      throw new Error("Falha ao atualizar o status do pedido.");

    return updatedOrder;
  }
}