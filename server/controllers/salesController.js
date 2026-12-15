const Movement = require('../models/Movement');
const { parseIstRange, formatIstDate, getIstDateString } = require('../utils/dateUtils');
const { AppError } = require('../middleware/errorMiddleware');

async function getSalesReport(req, res, next) {
  try {
    const { from, to } = req.query;

    let range;
    try {
      range = parseIstRange(from, to);
    } catch (err) {
      throw new AppError(err.message, 400);
    }

    const filter = {
      owner: req.userId,
      type: 'sale',
    };

    if (range.startDate || range.endDate) {
      filter.createdAt = {};
      if (range.startDate) filter.createdAt.$gte = range.startDate;
      if (range.endDate) filter.createdAt.$lte = range.endDate;
    }

    const sales = await Movement.find(filter)
      .populate('product', 'name sku category')
      .sort({ createdAt: -1, _id: -1 });

    let totalUnitsSold = 0;
    let totalTaxable = 0;
    let totalGst = 0;
    let totalProfit = 0;

    const rows = sales.map((sale) => {
      const taxable = sale.taxable || 0;
      const gst = sale.gst || 0;
      const profit = sale.profit || 0;
      const quantity = sale.quantity || 0;

      totalUnitsSold += quantity;
      totalTaxable += taxable;
      totalGst += gst;
      totalProfit += profit;

      return {
        _id: sale._id,
        createdAt: sale.createdAt,
        istDate: formatIstDate(sale.createdAt),
        istDateKey: getIstDateString(sale.createdAt),
        productId: sale.product?._id || null,
        productName: sale.product?.name || 'Deleted Product',
        sku: sale.product?.sku || 'N/A',
        category: sale.product?.category || 'Other',
        quantity,
        unitPrice: sale.unitPrice || 0,
        taxable,
        gst,
        costRemoved: sale.costRemoved || 0,
        profit,
        note: sale.note || '',
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        sales: rows,
        totals: {
          totalUnitsSold,
          totalTaxable,
          totalGst,
          totalProfit,
          totalRevenue: totalTaxable + totalGst,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSalesReport,
};
