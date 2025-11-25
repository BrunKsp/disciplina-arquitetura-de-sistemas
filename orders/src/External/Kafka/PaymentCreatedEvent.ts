export interface PaymentCreatedEvent {
  eventId: string;
  eventType: 'payment.created';
  timestamp: string;
  data: {
    orderId: string;
    clientId: string;
    amount: number;
    typePaymentIds: string[];
    products: Array<{
      productId: string;
      productName: string;
      quantity: number;
      unitPrice: number;
    }>;
  };
}