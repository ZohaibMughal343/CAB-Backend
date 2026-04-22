const mongoose = require('mongoose');
const Order = require('../models/Order.cjs');
const dayjs = require('dayjs');

// get all orders user
module.exports.getOrderByUser = async (req, res, next) => {
  const { page, limit } = req.query;

  const pages = Number(page) || 1;
  const limits = Number(limit) || 8;
  const skip = (pages - 1) * limits;

  const totalDoc = await Order.countDocuments({ user: req.user._id });

  // total padding order count
  const totalPendingOrder = await Order.aggregate([
    {
      $match: {
        status: 'pending',
        user: mongoose.Types.ObjectId(req.user._id),
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$totalAmount' },
        count: {
          $sum: 1,
        },
      },
    },
  ]);

  // total padding order count
  const totalProcessingOrder = await Order.aggregate([
    {
      $match: {
        status: 'processing',
        user: mongoose.Types.ObjectId(req.user._id),
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$totalAmount' },
        count: {
          $sum: 1,
        },
      },
    },
  ]);

  const totalDeliveredOrder = await Order.aggregate([
    {
      $match: {
        status: 'delivered',
        user: mongoose.Types.ObjectId(req.user._id),
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$totalAmount' },
        count: {
          $sum: 1,
        },
      },
    },
  ]);

  // today order amount

  // query for orders
  const orders = await Order.find({ user: req.user._id }).sort({ _id: -1 });

  res.send({
    orders,
    pending: totalPendingOrder.length === 0 ? 0 : totalPendingOrder[0].count,
    processing:
      totalProcessingOrder.length === 0 ? 0 : totalProcessingOrder[0].count,
    delivered:
      totalDeliveredOrder.length === 0 ? 0 : totalDeliveredOrder[0].count,

    totalDoc,
  });
};

// getOrderById
module.exports.getOrderById = async (req, res) => {
  const order = await Order.findById(req.params.id);
  res.status(200).json({
    success: true,
    order,
  });
};

// getDashboardAmount
exports.getDashboardAmount = async (req, res, next) => {
  const todayStart = dayjs().startOf('day');
  const todayEnd = dayjs().endOf('day');

  const yesterdayStart = dayjs().subtract(1, 'day').startOf('day');
  const yesterdayEnd = dayjs().subtract(1, 'day').endOf('day');

  const monthStart = dayjs().startOf('month');
  const monthEnd = dayjs().endOf('month');

  // Get today's orders count
  const todayOrderAmount = await Order.countDocuments({
    createdAt: { $gte: todayStart.toDate(), $lte: todayEnd.toDate() },
  });

  // Get yesterday's orders count
  const yesterdayOrderAmount = await Order.countDocuments({
    createdAt: { $gte: yesterdayStart.toDate(), $lte: yesterdayEnd.toDate() },
  });

  // Get monthly orders count
  const monthlyOrderAmount = await Order.countDocuments({
    createdAt: { $gte: monthStart.toDate(), $lte: monthEnd.toDate() },
  });

  // Get total orders count
  const totalOrderAmount = await Order.countDocuments();

  res.status(200).send({
    todayOrderAmount,
    yesterdayOrderAmount,
    monthlyOrderAmount,
    totalOrderAmount,
  });
};
exports.getSalesReportByInterval = async (req, res, next) => {
  const { interval = 'week' } = req.query;
  const now = new Date();

  if (interval === 'week') {
    const fromDate = new Date(now);
    fromDate.setDate(now.getDate() - 6); // Include today + last 6 days

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const report = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: fromDate },
        },
      },
      {
        $group: {
          _id: { $dayOfWeek: '$createdAt' }, // 1 = Sun, 7 = Sat
          totalAmount: { $sum: '$totalAmount' },
        },
      },
      {
        $project: {
          _id: 0,
          dayIndex: '$_id',
          totalAmount: 1,
        },
      },
    ]);

    // Map results to Mon–Sun (starting from Monday)
    const dayIndexToName = {
      1: 'Sun',
      2: 'Mon',
      3: 'Tue',
      4: 'Wed',
      5: 'Thu',
      6: 'Fri',
      7: 'Sat',
    };

    // Fill in all 7 days (Mon to Sun)
    const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const formattedReport = weekDays.map((day) => {
      const entry = report.find((r) => dayIndexToName[r.dayIndex] === day);
      return {
        day,
        totalAmount: entry ? entry.totalAmount : 0,
      };
    });

    return res.status(200).json({ success: true, report: formattedReport });
  }

  if (interval === 'month') {
    const fromDate = new Date(now.getFullYear(), now.getMonth() - 3, 1);

    const report = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: fromDate },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          total: { $sum: '$totalAmount' },
        },
      },
      {
        $project: {
          _id: 0,
          total: 1,
          monthNumber: '$_id.month',
          year: '$_id.year',
          month: {
            $let: {
              vars: {
                months: [
                  '',
                  'Jan',
                  'Feb',
                  'Mar',
                  'Apr',
                  'May',
                  'Jun',
                  'Jul',
                  'Aug',
                  'Sep',
                  'Oct',
                  'Nov',
                  'Dec',
                ],
              },
              in: { $arrayElemAt: ['$$months', '$_id.month'] },
            },
          },
        },
      },
      {
        $sort: {
          year: 1,
          monthNumber: 1,
        },
      },
    ]);

    return res.status(200).json({ success: true, salesReport: report });
  }

  return res.status(400).json({
    success: false,
    message: "Invalid interval. Use 'week' or 'month'.",
  });
};

// Most Selling Category
exports.mostSellingCategory = async (req, res, next) => {
  const categoryData = await Order.aggregate([
    {
      $unwind: '$cart', // Deconstruct the cart array
    },
    {
      $group: {
        _id: '$cart.parent',
        count: { $sum: '$cart.orderQuantity' },
      },
    },
    {
      $sort: { count: -1 },
    },
    {
      $limit: 5,
    },
  ]);

  res.status(200).json({ categoryData });
};

// dashboard recent order
exports.getDashboardRecentOrder = async (req, res, next) => {
  const queryObject = {
    status: { $in: ['pending', 'processing', 'delivered', 'cancel'] },
  };
  const totalDoc = await Order.countDocuments(queryObject);
  const orders = await Order.aggregate([
    { $match: queryObject },
    { $sort: { updatedAt: -1 } },
    {
      $project: {
        invoice: 1,
        createdAt: 1,
        updatedAt: 1,
        paymentMethod: 1,
        paymentStatus: 1,
        name: 1,
        user: 1,
        totalAmount: 1,
        status: 1,
      },
    },
  ]);

  res.status(200).send({
    orders: orders,
    totalOrder: totalDoc,
  });
};
