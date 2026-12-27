const express = require('express');
const controller = require('../controllers/stats.controller');
const requireAuth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.get('/', requireAuth, asyncHandler(controller.dashboard));

module.exports = router;
