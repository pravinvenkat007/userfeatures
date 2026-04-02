const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// In-memory data so the app works without MongoDB

let products = [];
let orders = [];
const users = {};

function initSampleData() {
  if (products.length > 0) return;

  const sampleProducts = [
    {
      name: 'Classic White T-Shirt',
      description: 'Soft cotton tee perfect for everyday wear.',
      price: 19.99,
      category: 'Clothing',
      imageUrl:
        'https://images.pexels.com/photos/1002638/pexels-photo-1002638.jpeg',
    },
    {
      name: 'Wireless Headphones',
      description: 'Noise-cancelling over-ear headphones with deep bass.',
      price: 129.99,
      category: 'Electronics',
      imageUrl:
        'https://images.pexels.com/photos/374870/pexels-photo-374870.jpeg',
    },
    {
      name: 'Minimalist Watch',
      description: 'Sleek stainless steel watch with leather strap.',
      price: 89.0,
      category: 'Accessories',
      imageUrl:
        'https://images.pexels.com/photos/190819/pexels-photo-190819.jpeg',
    },
    {
      name: 'Running Sneakers',
      description: 'Lightweight running shoes with breathable mesh.',
      price: 74.5,
      category: 'Footwear',
      imageUrl: 'https://images.pexels.com/photos/19090/pexels-photo.jpg',
    },
  ];

  products = sampleProducts.map((p, index) => ({
    _id: `p${index + 1}`,
    ...p,
  }));

  console.log('Seeded in-memory sample products');
}

function getOrCreateUser(userId = 'demo-user') {
  if (!users[userId]) {
    users[userId] = {
      userId,
      cartItems: [],
      wishlist: [],
    };
  }
  return users[userId];
}

initSampleData();

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', storage: 'in-memory' });
});

app.get('/api/products', (req, res) => {
  const { search, category, minPrice, maxPrice } = req.query;
  let list = [...products];

  if (search) {
    const s = String(search).toLowerCase();
    list = list.filter((p) => p.name.toLowerCase().includes(s));
  }

  if (category && category !== 'All') {
    list = list.filter((p) => p.category === category);
  }

  if (minPrice || maxPrice) {
    list = list.filter((p) => {
      const price = p.price;
      if (minPrice && price < Number(minPrice)) return false;
      if (maxPrice && price > Number(maxPrice)) return false;
      return true;
    });
  }

  list.sort((a, b) => a.name.localeCompare(b.name));
  res.json(list);
});

app.get('/api/cart', (req, res) => {
  const user = getOrCreateUser();

  const items = user.cartItems.map((ci) => ({
    product: products.find((p) => p._id === ci.productId),
    quantity: ci.quantity,
  }));

  res.json(items);
});

app.post('/api/cart/add', (req, res) => {
  const { productId } = req.body;
  const user = getOrCreateUser();

  const existing = user.cartItems.find((ci) => ci.productId === productId);
  if (existing) {
    existing.quantity += 1;
  } else {
    user.cartItems.push({ productId, quantity: 1 });
  }

  const items = user.cartItems.map((ci) => ({
    product: products.find((p) => p._id === ci.productId),
    quantity: ci.quantity,
  }));

  res.json(items);
});

app.post('/api/cart/update', (req, res) => {
  const { productId, quantity } = req.body;
  const user = getOrCreateUser();

  const item = user.cartItems.find((ci) => ci.productId === productId);
  if (!item) {
    return res.status(404).json({ error: 'Item not found in cart' });
  }

  if (quantity <= 0) {
    user.cartItems = user.cartItems.filter(
      (ci) => ci.productId !== productId
    );
  } else {
    item.quantity = quantity;
  }

  const items = user.cartItems.map((ci) => ({
    product: products.find((p) => p._id === ci.productId),
    quantity: ci.quantity,
  }));

  res.json(items);
});

app.delete('/api/cart/:productId', (req, res) => {
  const { productId } = req.params;
  const user = getOrCreateUser();

  user.cartItems = user.cartItems.filter(
    (ci) => ci.productId !== productId
  );

  const items = user.cartItems.map((ci) => ({
    product: products.find((p) => p._id === ci.productId),
    quantity: ci.quantity,
  }));

  res.json(items);
});

app.get('/api/wishlist', (req, res) => {
  const user = getOrCreateUser();
  const list = user.wishlist
    .map((id) => products.find((p) => p._id === id))
    .filter(Boolean);
  res.json(list);
});

app.post('/api/wishlist/toggle', (req, res) => {
  const { productId } = req.body;
  const user = getOrCreateUser();

  const exists = user.wishlist.includes(productId);
  if (exists) {
    user.wishlist = user.wishlist.filter((id) => id !== productId);
  } else {
    user.wishlist.push(productId);
  }

  const list = user.wishlist
    .map((id) => products.find((p) => p._id === id))
    .filter(Boolean);
  res.json(list);
});

app.get('/api/orders', (req, res) => {
  const userOrders = orders
    .filter((o) => o.userId === 'demo-user')
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  res.json(userOrders);
});

app.post('/api/orders', (req, res) => {
  const user = getOrCreateUser();

  if (!user.cartItems.length) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const items = user.cartItems.map((ci) => {
    const product = products.find((p) => p._id === ci.productId);
    return {
      product,
      quantity: ci.quantity,
      price: product.price,
    };
  });

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const order = {
    _id: `o${Date.now()}`,
    userId: 'demo-user',
    items,
    total,
    createdAt: new Date().toISOString(),
  };

  orders.push(order);
  user.cartItems = [];

  res.status(201).json(order);
});

app.listen(PORT, () => {
  console.log(`Backend server listening on port ${PORT} (in-memory mode)`);
});

