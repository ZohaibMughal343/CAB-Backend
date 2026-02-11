const { createSalesOrder } = require('../services/zoho.service.cjs');

exports.sendOrderToZoho = async (req, res) => {
  const order = req.body;

  const response = await createSalesOrder(order);

  res.status(200).json({
    success: true,
    message: 'Order sent to Zoho CRM',
    data: response,
  });
};
