const express = require('express');
const { getSalesReport } = require('../controllers/salesController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);
router.get('/', getSalesReport);

module.exports = router;
