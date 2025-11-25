import express from "express";
import paymentsRouter from "./Api/Controllers/PaymentController";
import { PaymentService } from "./Application/Services/PaymentService";
import { PaymentRepository } from "./Infrastucture/Repositories/PaymentRepository";
import { OrdersServiceHttpClient } from "./External/apiOrders";
import { ProductServiceHttpClient } from "./External/apiProducts";
import { PrismaClient } from "@prisma/client";
import { KafkaConsumer } from "./External/Kafka/KafkaConsumer";

// Start express
const app = express();
app.use(express.json());

app.use("/api/payments", paymentsRouter);

app.listen(3000, async () => {
  console.log("Server running on http://localhost:3000");

  // Inicie o consumer Kafka para processar eventos de pagamento (se o broker estiver disponível)
  try {
    const prisma = new PrismaClient();
    const paymentService = new PaymentService(
      new PaymentRepository(prisma),
      new OrdersServiceHttpClient(),
      new ProductServiceHttpClient()
    );

    const consumer = new KafkaConsumer();
    await consumer.start(paymentService);
  } catch (err) {
    console.error('Não foi possível iniciar o Kafka consumer:', err);
  }
});
