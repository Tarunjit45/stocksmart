const Product = require('../models/Product');
const Movement = require('../models/Movement');
const { getLast7IstDaysWindow, formatIstDateTime } = require('../utils/dateUtils');
const { serializeProduct } = require('./productController');

async function getDashboardStats(req, res, next) {
  try {
    const ownerId = req.userId;
    const sevenDayWindow = getLast7IstDaysWindow();

    const [
      products,
      profitAgg,
      unitsLast7Agg,
      recentMovementsRaw,
    ] = await Promise.all([
      Product.find({ owner: ownerId }).sort({ createdAt: -1 }),
      Movement.aggregate([
        { $match: { owner: ownerId, type: 'sale' } },
        { $group: { _id: null, totalProfit: { $sum: { $ifNull: ['$profit', 0] } } } },
      ]),
      Movement.aggregate([
        {
          $match: {
            owner: ownerId,
            type: 'sale',
            createdAt: { $gte: sevenDayWindow.start, $lte: sevenDayWindow.end },
          },
        },
        { $group: { _id: null, totalUnits: { $sum: '$quantity' } } },
      ]),
      Movement.find({ owner: ownerId })
        .populate('product', 'name sku category')
        .sort({ createdAt: -1, _id: -1 })
        .limit(8),
    ]);

    let totalUnitsInStock = 0;
    let totalStockValue = 0;
    const lowStockProducts = [];

    for (const p of products) {
      totalUnitsInStock += p.quantity;
      totalStockValue += p.stockValue;
      if (p.quantity < p.lowStockThreshold) {
        lowStockProducts.push(serializeProduct(p));
      }
    }

    const totalProfit = profitAgg.length > 0 ? profitAgg[0].totalProfit : 0;
    const unitsSoldLast7Days = unitsLast7Agg.length > 0 ? unitsLast7Agg[0].totalUnits : 0;

    // Category breakdown for inventory overview / Recharts visualization
    const categoryMap = {};
    for (const p of products) {
      if (!categoryMap[p.category]) {
        categoryMap[p.category] = { category: p.category, products: 0, units: 0, stockValue: 0 };
      }
      categoryMap[p.category].products += 1;
      categoryMap[p.category].units += p.quantity;
      categoryMap[p.category].stockValue += p.stockValue;
    }

    const recentMovements = recentMovementsRaw.map((m) => ({
      _id: m._id,
      type: m.type,
      quantity: m.quantity,
      unitCost: m.unitCost,
      unitPrice: m.unitPrice,
      taxable: m.taxable,
      gst: m.gst,
      profit: m.profit,
      note: m.note,
      createdAt: m.createdAt,
      istDateTime: formatIstDateTime(m.createdAt),
      productId: m.product?._id || null,
      productName: m.product?.name || 'Deleted Product',
      sku: m.product?.sku || 'N/A',
    }));

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalProducts: products.length,
          totalUnitsInStock,
          totalStockValue,
          totalProfit,
          lowStockCount: lowStockProducts.length,
          unitsSoldLast7Days,
        },
        sevenDayWindow: {
          startIstDate: sevenDayWindow.startIstDate,
          endIstDate: sevenDayWindow.endIstDate,
        },
        lowStockProducts,
        recentMovements,
        categoryBreakdown: Object.values(categoryMap),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboardStats,
};
