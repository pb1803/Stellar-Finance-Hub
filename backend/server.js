const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');

const chitFundRoutes = require('./routes/chitFund');
const predictionRoutes = require('./routes/prediction');
const arbitrageRoutes = require('./routes/arbitrage');
const reputationRoutes = require('./routes/reputation');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(bodyParser.json());

// Mount new routes
app.use('/api/chit-funds', chitFundRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/arbitrage', arbitrageRoutes);
app.use('/api/reputation', reputationRoutes);

// Utility
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// In-memory state
const users = new Map();

// Initialize users: priya, rahul
const now = () => Math.floor(Date.now() / 1000);
users.set('priya', {
	id: 'priya',
	balance: 50000,
	stake: 0,
	reputation: 500,
	yieldAccrued: 0,
	lastYieldTime: now(),
});

users.set('rahul', {
	id: 'rahul',
	balance: 100000,
	stake: 0,
	reputation: 610,
	yieldAccrued: 0,
	lastYieldTime: now(),
});

// Simulated arbitrage logs (5 recent trades)
const arbitrageLogs = [];
for (let i = 1; i <= 5; i++) {
	arbitrageLogs.push({
		id: `arb-${i}`,
		profit: Number((Math.random() * 200 + 10).toFixed(2)),
		time: new Date(Date.now() - i * 1000 * 60).toISOString(),
	});
}

// Constants for yield calculations
const APY = 0.09; // 9% APY
const SECONDS_PER_YEAR = 365 * 24 * 60 * 60;

// Routes

// Get user data
app.get('/api/user/:id', (req, res) => {
	const id = req.params.id;
	const user = users.get(id);
	if (!user) return res.status(404).json({ error: 'User not found' });
	return res.json(user);
});

// Join chit: decreases balance, adds 10 reputation
app.post('/api/join-chit', (req, res) => {
	const { user: userId, amount } = req.body;
	if (!userId || typeof amount !== 'number') {
		return res.status(400).json({ error: 'Invalid request, provide user and amount (number)' });
	}
	const user = users.get(userId);
	if (!user) return res.status(404).json({ error: 'User not found' });
	if (amount <= 0) return res.status(400).json({ error: 'Amount must be positive' });
	if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

	user.balance -= amount;
	user.reputation = clamp(user.reputation + 10, 300, 900);

	return res.json({ success: true, user });
});

// Stake: move amount from balance to stake
app.post('/api/stake', (req, res) => {
	const { user: userId, amount } = req.body;
	if (!userId || typeof amount !== 'number') {
		return res.status(400).json({ error: 'Invalid request, provide user and amount (number)' });
	}
	const user = users.get(userId);
	if (!user) return res.status(404).json({ error: 'User not found' });
	if (amount <= 0) return res.status(400).json({ error: 'Amount must be positive' });
	if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

	user.balance -= amount;
	user.stake += amount;

	return res.json({ success: true, user });
});

// Reputation update: add points and clamp between 300 and 900
app.post('/api/reputation-update', (req, res) => {
	const { user: userId, points } = req.body;
	if (!userId || typeof points !== 'number') {
		return res.status(400).json({ error: 'Invalid request, provide user and points (number)' });
	}
	const user = users.get(userId);
	if (!user) return res.status(404).json({ error: 'User not found' });

	user.reputation = clamp(user.reputation + points, 300, 900);

	return res.json({ success: true, user });
});

// Yield simulation: increases user's yieldAccrued based on stake and time elapsed
app.get('/api/yield/:user', (req, res) => {
	const userId = req.params.user;
	const user = users.get(userId);
	if (!user) return res.status(404).json({ error: 'User not found' });

	const nowSec = now();
	const elapsed = Math.max(0, nowSec - (user.lastYieldTime || nowSec));
	// yield = stake * APY * (elapsedSeconds / secondsPerYear)
	const yieldSinceLast = user.stake * APY * (elapsed / SECONDS_PER_YEAR);
	// accumulate
	user.yieldAccrued += yieldSinceLast;
	user.lastYieldTime = nowSec;

	return res.json({
		success: true,
		user: userId,
		yieldSinceLast: Number(yieldSinceLast.toFixed(8)),
		yieldAccrued: Number(user.yieldAccrued.toFixed(8)),
		elapsedSeconds: elapsed,
	});
});

// Get arbitrage logs
app.get('/api/arbitrage-logs', (req, res) => {
	return res.json(arbitrageLogs);
});

// Default route
app.get('/', (req, res) => res.send('Stellar Finance Hub backend running'));

app.listen(PORT, () => {
	console.log(`Server listening on port ${PORT}`);
});
