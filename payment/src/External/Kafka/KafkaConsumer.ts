import { Kafka } from 'kafkajs';
import { PaymentService } from '../../Application/Services/PaymentService';

const PAYMENT_TOPIC = 'payment.created';

export class KafkaConsumer {
  private kafka: Kafka;

  constructor() {
    this.kafka = new Kafka({
      clientId: 'payment-service-consumer',
      brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
      retry: { retries: 8 },
    });
  }

  async start(paymentService: PaymentService) {
    const consumer = this.kafka.consumer({ groupId: 'payment-service-group' });
    await consumer.connect();
    await consumer.subscribe({ topic: PAYMENT_TOPIC, fromBeginning: false });

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          if (!message.value) return;
          const event = JSON.parse(message.value.toString());
          const data = event.data;

          // Map event to CreatePaymentDTO used by PaymentService
          const dto = {
            orderId: data.orderId,
            typePaymentIds: data.typePaymentIds ?? [],
            amountPaid: data.amount ?? 0,
            paidAt: null,
          };

          console.log('KafkaConsumer: recebendo evento payment.created para order', data.orderId);

          // Create payment record (fire-and-forget for now)
          try {
            await paymentService.create(dto as any);
            console.log('Pagamento criado no DB a partir do evento Kafka para order', data.orderId);
          } catch (err) {
            console.error('Erro ao criar pagamento a partir do evento Kafka:', err);
            // Consider retry or DLQ in production
          }
        } catch (err) {
          console.error('Erro ao processar mensagem Kafka:', err);
        }
      },
    });

    console.log('✓ Kafka consumer iniciado (payment-service)');
  }
}
