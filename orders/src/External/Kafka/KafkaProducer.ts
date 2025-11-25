import { Kafka, Producer, ProducerRecord } from "kafkajs";

export class KafkaProducer {
  private kafka: Kafka;
  private producer: Producer;
  private connected: boolean = false;

  constructor() {
    this.kafka = new Kafka({
      clientId: "orders-service",
      brokers: [process.env.KAFKA_BROKER || "localhost:9092"],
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
      console.log("✓ Kafka Producer conectado");
    }
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
      console.log("✓ Kafka Producer desconectado");
    }
  }

  async send(record: ProducerRecord): Promise<void> {
    if (!this.connected) {
      throw new Error("Producer não está conectado");
    }
    await this.producer.send(record);
  }

  async sendMessage<T>(
    topic: string,
    key: string,
    value: T,
    headers?: Record<string, string>
  ): Promise<void> {
    const message: any = {
      key,
      value: JSON.stringify(value),
    };

    // Só adiciona headers se existir
    if (headers) {
      message.headers = Object.fromEntries(
        Object.entries(headers).map(([k, v]) => [k, Buffer.from(v)])
      );
    }

    await this.send({
      topic,
      messages: [message],
    });
  }
}
