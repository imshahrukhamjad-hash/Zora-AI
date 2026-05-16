const express = require('express');
const router = express.Router();
const { processVoiceInput } = require('../controllers/aiController');

// POST /api/ai/ask
router.post('/ask', processVoiceInput);

module.exports = router;
