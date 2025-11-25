import { KafkaProducerService } from './KafkaProducerService';

let kafkaProducerInstance: KafkaProducerService | null = null;
let isConnecting = false;

export async function initKafkaProducer(): Promise<void> {
  if (kafkaProducerInstance || isConnecting) {
    return;
  }

  isConnecting = true;
  try {
    kafkaProducerInstance = new KafkaProducerService();
    await kafkaProducerInstance.connect();
    console.log('✓ Kafka Producer singleton inicializado');
  } catch (error) {
    console.error('❌ Erro ao inicializar Kafka Producer:', error);
    kafkaProducerInstance = null;
    throw error;
  } finally {
    isConnecting = false;
  }
}

export function getKafkaProducer(): KafkaProducerService {
  if (!kafkaProducerInstance) {
    throw new Error('Kafka Producer não foi inicializado! Chame initKafkaProducer() primeiro.');
  }
  return kafkaProducerInstance;
}

export function getKafkaProducerSafe(): KafkaProducerService | null {
  return kafkaProducerInstance;
}

export async function disconnectKafkaProducer(): Promise<void> {
  if (kafkaProducerInstance) {
    await kafkaProducerInstance.disconnect();
    kafkaProducerInstance = null;
    console.log('✓ Kafka Producer desconectado');
  }
}