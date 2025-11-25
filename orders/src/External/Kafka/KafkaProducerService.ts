import { Kafka, Producer } from "kafkajs";

export class KafkaProducerService {
  private kafka: Kafka;
  private producer: Producer;
  private connected: boolean = false;

  constructor() {
    this.kafka = new Kafka({
      clientId: 'orders-service',
      brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
      retry: {
        retries: 8,
        initialRetryTime: 300,
      },
    });
    this.producer = this.kafka.producer();
  }

  async connect(): Promise<void> {
    if (!this.connected) {
      await this.producer.connect();
      this.connected = true;
      console.log('✓ Kafka Producer conectado (order-service)');
    }
  }

  async publishPaymentCreated(
    orderId: string,
    clientId: string,
    amount: number,
    typePaymentIds: number[],
    products: any[]
  ): Promise<void> {
    if (!this.connected) {
      throw new Error('Kafka Producer não está conectado!');
    }

    const event = {
      eventType: 'payment.created',
      timestamp: new Date().toISOString(),
      data: {
        orderId,
        clientId,
        amount,
        typePaymentIds,
        products,
      },
    };

    await this.producer.send({
      topic: 'payment.created',
      messages: [
        {
          key: orderId,
          value: JSON.stringify(event),
        },
      ],
    });

    console.log(`✓ Mensagem enviada para Kafka: payment.created (order: ${orderId})`);
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
    }
  }
}