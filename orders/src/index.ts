import express from "express";
import ordersRouter from "./Api/Controllers/OrdersController";
import "dotenv/config";
import connectDB from "./Data/Db/Configurations/mongoose";
import { initKafkaProducer, disconnectKafkaProducer } from "./External/Kafka";

const app = express();
app.use(express.json());
app.use("/api/orders", ordersRouter);

const port = process.env.PORT || 3000;

async function startServer() {
  try {
    // 1. MongoDB primeiro
    await connectDB();
    console.log('✓ MongoDB conectado');
    
    // 2. Iniciar servidor HTTP
    const server = app.listen(port, () => {
      console.log(`🚀 Servidor rodando na porta ${port}`);
    });

    // 3. Kafka em background (retry automático se falhar)
    initKafkaProducer()
      .then(() => console.log('✓ Kafka pronto para uso'))
      .catch(err => {
        console.error('⚠️ Kafka não disponível ainda:', err.message);
        console.log('🔄 Servidor continuará funcionando. Kafka tentará reconectar...');
        
        // Retry após 10 segundos
        setTimeout(() => {
          console.log('🔄 Tentando reconectar ao Kafka...');
          initKafkaProducer().catch(e => 
            console.error('❌ Falha ao reconectar Kafka:', e.message)
          );
        }, 10000);
      });

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`\n${signal} recebido. Encerrando gracefully...`);
      
      server.close(async () => {
        console.log('✓ HTTP server fechado');
        await disconnectKafkaProducer();
        process.exit(0);
      });

      // Force após 10s
      setTimeout(() => {
        console.error('⚠️ Forçando encerramento...');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    console.error('❌ Erro crítico ao iniciar servidor:', error);
    process.exit(1);
  }
}

startServer();