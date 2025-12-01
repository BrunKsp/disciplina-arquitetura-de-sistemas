import axios from 'axios';

// Use Kong proxy endpoints so all external traffic goes through the API gateway
const KONG_PROXY = process.env.KONG_PROXY || 'http://localhost:8000';
const USER_API = `${KONG_PROXY}/users`;
const PRODUCT_API = `${KONG_PROXY}/products`;
const ORDER_API = `${KONG_PROXY}/orders`;
const PAYMENT_API = `${KONG_PROXY}/payments`;

async function wait(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

async function run() {
  console.log('Starting seed...');

  // 1) Create user
  console.log('Creating user...');
  const userResp = await axios.post(USER_API, {
    name: 'seed-user',
    email: `seed+${Date.now()}@example.com`
  }).catch(err => { throw err.response?.data ?? err });
  const user = userResp.data;
  console.log('User created', user.id || user._id);

  // 2) Create product
  console.log('Creating product...');
  const productResp = await axios.post(PRODUCT_API, {
    name: 'seed-product',
    price: 10,
    stock: 100
  }).catch(err => { throw err.response?.data ?? err });
  const product = productResp.data;
  console.log('Product created', product.id || product._id);

  // 3) Create order (this should publish Kafka event)
  console.log('Creating order...');
  const orderResp = await axios.post(ORDER_API, {
    clientId: user.id || user._id,
    products: [{ productId: product.id || product._id, quantity: 2 }],
    typePaymentIds: ['1']
  }).catch(err => { throw err.response?.data ?? err });
  const order = orderResp.data;
  console.log('Order created', order.id || order._id);

  // 4) Poll payment-service for payment for the created order
  console.log('Polling payment-service for payment record...');
  let tries = 0;
  while (tries < 20) {
    try {
      const payments = await axios.get(`${PAYMENT_API}/order/${order.id || order._id}`);
      const data = payments.data?.data ?? payments.data;
      if (Array.isArray(data) && data.length > 0) {
        console.log('Payment(s) found:', data);
        return;
      }
    } catch (err) {
      // ignore
    }
    tries++;
    await wait(1000);
  }

  console.log('No payment found after waiting. You may want to check logs.');
}

run().catch(err => {
  console.error('Seed failed', err);
  process.exit(1);
});
