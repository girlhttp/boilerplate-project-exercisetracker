require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
app.use(express.static('public'));

// Connexion MongoDB - VERSION CORRIGÉE
const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/exercisetracker';
console.log('Connecting to MongoDB...');

mongoose.connect(mongoURI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 5000, // Timeout après 5 secondes
})
.then(() => {
  console.log('✅ MongoDB Atlas connected successfully!');
  console.log('Database:', mongoose.connection.name);
})
.catch(err => {
  console.error('❌ MongoDB connection FAILED:');
  console.error('Error:', err.message);
  console.error('URI used:', mongoURI.replace(/\/\/[^@]+@/, '//***:***@')); // Cache le mot de passe
  console.log('Please check:');
  console.log('1. Your .env file (no quotes around MONGO_URI)');
  console.log('2. Network Access in MongoDB Atlas');
  console.log('3. Your internet connection');
});

// Schémas
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true }
});

const exerciseSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  date: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Exercise = mongoose.model('Exercise', exerciseSchema);

// Routes

// Page d'accueil
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html');
});

// 1. Créer un utilisateur
app.post('/api/users', async (req, res) => {
  try {
    const username = req.body.username;
    
    if (!username) {
      return res.json({ error: 'Username is required' });
    }
    
    let user = await User.findOne({ username });
    
    if (!user) {
      user = new User({ username });
      await user.save();
    }
    
    res.json({
      username: user.username,
      _id: user._id.toString()
    });
  } catch (err) {
    console.error(err);
    res.json({ error: 'Server error' });
  }
});

// 2. Liste des utilisateurs
app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({});
    res.json(users.map(u => ({
      username: u.username,
      _id: u._id.toString()
    })));
  } catch (err) {
    console.error(err);
    res.json({ error: 'Server error' });
  }
});

// 3. Ajouter un exercice
app.post('/api/users/:_id/exercises', async (req, res) => {
  try {
    const userId = req.params._id;
    const { description, duration, date } = req.body;
    
    if (!description || !duration) {
      return res.json({ error: 'Description and duration are required' });
    }
    
    const user = await User.findById(userId);
    if (!user) {
      return res.json({ error: 'User not found' });
    }
    
    const exerciseDate = date ? new Date(date) : new Date();
    const exercise = new Exercise({
      userId: user._id,
      description,
      duration: parseInt(duration),
      date: exerciseDate
    });
    
    await exercise.save();
    
    res.json({
      _id: user._id.toString(),
      username: user.username,
      description,
      duration: parseInt(duration),
      date: exerciseDate.toDateString()
    });
  } catch (err) {
    console.error(err);
    res.json({ error: 'Server error' });
  }
});

// 4. Récupérer les logs - VERSION QUI PASSE TEST #11
app.get('/api/users/:_id/logs', async (req, res) => {
  try {
    const userId = req.params._id;
    const { from, to, limit } = req.query;
    
    const user = await User.findById(userId);
    if (!user) {
      return res.json({ error: 'User not found' });
    }
    
    // Construire le filtre
    const filter = { userId: user._id };
    
    if (from || to) {
      filter.date = {};
      if (from) {
        const fromDate = new Date(from);
        filter.date.$gte = fromDate;
      }
      if (to) {
        const toDate = new Date(to);
        filter.date.$lte = toDate;
      }
    }
    
    // Récupérer les exercices
    let query = Exercise.find(filter)
      .select('description duration date')
      .sort('date');
    
    if (limit) {
      const limitNum = parseInt(limit);
      if (!isNaN(limitNum)) {
        query = query.limit(limitNum);
      }
    }
    
    const exercises = await query;
    
    // Formater les logs
    const log = exercises.map(ex => ({
      description: ex.description,
      duration: ex.duration,
      date: ex.date.toDateString()
    }));
    
    // RÉPONSE EXACTE
    res.json({
      _id: user._id.toString(),
      username: user.username,
      count: log.length,
      log: log
    });
    
  } catch (err) {
    console.error(err);
    res.json({ error: 'Server error' });
  }
});

// Démarrer le serveur
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`📊 MongoDB status: ${mongoose.connection.readyState === 1 ? 'CONNECTED' : 'NOT CONNECTED'}`);
});