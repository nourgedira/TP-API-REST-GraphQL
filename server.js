const fs = require('fs');
const path = require('path');
const express = require('express');
const { buildSchema } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');

const dbPromise = require('./db');
const userResolver = require('./userResolver');

const app = express();
const port = 5000;

/* ==========================================
   1. MIDDLEWARES (DOIVENT ÊTRE EN PREMIER)
   ========================================== */
// Permet de lire le corps des requêtes JSON (req.body)
app.use(express.json()); 
// Permet de lire les formulaires classiques
app.use(express.urlencoded({ extended: true })); 

/* ==========================================
   2. CONFIGURATION GRAPHQL
   ========================================== */
const schema = buildSchema(
  fs.readFileSync(path.join(__dirname, 'schema.gql'), 'utf8')
);

/* ==========================================
   3. ROUTES REST API
   ========================================== */

// Accueil
app.get('/', (req, res) => {
  res.json({
    message: 'TP REST / GraphQL avec RxDB',
    rest: {
      list: 'GET /users',
      one: 'GET /users/:id',
      create: 'POST /users',
      update: 'PUT /users/:id',
      delete: 'DELETE /users/:id'
    },
    graphql: 'POST /graphql'
  });
});

// LISTER TOUS LES UTILISATEURS
app.get('/users', async (req, res) => {
  const { users } = await dbPromise;
  const docs = await users.find().exec();
  res.json(docs.map(d => d.toJSON()));
});

// RÉCUPÉRER UN UTILISATEUR PAR ID
app.get('/users/:id', async (req, res) => {
  const { users } = await dbPromise;
  const doc = await users.findOne(req.params.id).exec();

  if (!doc) {
    return res.status(404).json({ error: 'Utilisateur non trouvé' });
  }
  res.json(doc.toJSON());
});

// CRÉER UN UTILISATEUR (C'est ici que ça bloquait)
app.post('/users', async (req, res) => {
  try {
    console.log("BODY RECEIVED:", req.body); // Si ça affiche {}, vérifie tes Headers Postman

    if (!req.body || Object.keys(req.body).length === 0) {
        throw new Error("Le corps de la requête est vide. Vérifie le Content-Type dans Postman.");
    }

    const created = await userResolver.addUser(req.body);
    res.status(201).json(created);

  } catch (error) {
    console.error("Erreur création:", error.message);
    res.status(400).json({ error: error.message });
  }
});

// MODIFIER UN UTILISATEUR
app.put('/users/:id', async (req, res) => {
  try {
    const updated = await userResolver.updateUser({
      id: req.params.id,
      ...req.body
    });

    if (!updated) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// SUPPRIMER UN UTILISATEUR
app.delete('/users/:id', async (req, res) => {
  try {
    const deleted = await userResolver.deleteUser({
      id: req.params.id
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }
    res.json({ message: 'success' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/* ==========================================
   4. ROUTE GRAPHQL
   ========================================== */
app.all('/graphql', createHandler({
  schema,
  rootValue: userResolver
}));

/* ==========================================
   5. DÉMARRAGE DU SERVEUR
   ========================================== */
app.listen(port, () => {
  console.log(`🚀 Serveur démarré sur http://localhost:${port}`);
  console.log(`🔷 GraphQL: http://localhost:${port}/graphql`);
});