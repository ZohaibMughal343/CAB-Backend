const path = require('node:path');

const cookieParser = require('cookie-parser');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const chalk = require('chalk');
const cors = require('cors');

// internal
const corsOptions = require('./config/corsOptions.cjs');
const bootstrap = require('./config/bootstrap.cjs');
bootstrap();

const urlVersioning = require('./middleware/apiVersioning.cjs');
const globalErrorHandler = require('./middleware/global-error-handler.cjs');
const { generalLimiter } = require('./middleware/expresslimit.cjs');
const { strictLimiter } = require('./middleware/expresslimit.cjs');
const categoryRouter = require('./routes/category.routes.cjs');
const productsRouter = require('./routes/product.routes.cjs');
const couponRouter = require('./routes/coupon.routes.cjs');
const userRouter = require('./routes/user.routes.cjs');
const orderRouter = require('./routes/order.routes.cjs');
const userOrderRouter = require('./routes/userOrder.routes.cjs');
const adminRouter = require('./routes/admin.routes.cjs');
const templateRouter = require('./routes/template.routes.cjs');
const templatePaidRouter = require('./routes/templatePaid.routes.cjs');
const subscriptionRouter = require('./routes/subscription.routes.cjs');
const templateCategoryRouter = require('./routes/templateCategory.routes.cjs');
const elementCategoryRouter = require('./routes/elementCategory.routes.cjs');
const imageGallaryRouter = require('./routes/image.routes.cjs');
const fontRouter = require('./routes/font.routes.cjs');
const elementRouter = require('./routes/element.routes.cjs');
const projectRouter = require('./routes/project.routes.cjs');
const shipmentRouter = require('./routes/shipment.routes.cjs');
const feedbackRouter = require('./routes/feedback.routes.cjs');
const referralRouter = require('./routes/referral.routes.cjs');
const integrationRouter = require('./routes/integration.routes.cjs');

// Initializing an Express application instance
const app = express();

// Apply Cross Origin Resource Sharing (CORS) Middleware
app.use(cors(corsOptions));

// Apply Cookie Parser Middleware For HTTP Requests
app.use(cookieParser());

// Apply Helmet Middleware for securing HTTP Request and Response headers
app.use(helmet());

// prevent Vercel + browser cache
app.use((req, res, next) => {
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate'
  );
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});

// const subscriptionController = require('./controller/subscription.controller.cjs');
const orderController = require('./controller/order.controller.cjs');
const {
  handleEasyPostWebhook,
} = require('./controller/shipment.controller.cjs');
const Cloudinary = require('./helpers/cloudinary.helpers.cjs');

// Apply Stripe Webhook Middleware
app.post(
  '/api/v1/orders/stripe/webhook',
  express.raw({ type: 'application/json' }),
  orderController.stripeWebhook
);

// EasyPost webhook (must be before other routes, no JSON parsing)
app.post(
  '/api/v1/shipments/webhook',
  express.raw({ type: 'application/json' }),
  handleEasyPostWebhook
);

// Apply JSON parsing middleware with 16kb request size limit
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('short'));
}

app.use((req, res, next) => {
  console.log(
    chalk.blue(`[${new Date().toISOString()}]`),
    chalk.green(req.method),
    chalk.yellow(req.originalUrl)
  );
  next();
});

// Apply Root Route Handler
app.get('/', (req, res) => res.send('App successfully running'));

// Apply URL-based API Versioning Middleware
app.use(urlVersioning('v1'));

// Routes
app.use('/api/v1/products', generalLimiter, productsRouter);
app.use('/api/v1/category', generalLimiter, categoryRouter);
app.use('/api/v1/coupon', strictLimiter, couponRouter);
app.use('/api/v1/users', userRouter); //limiter inside route
app.use('/api/v1/orders', generalLimiter, orderRouter);
app.use('/api/v1/user-order', generalLimiter, userOrderRouter);
app.use('/api/v1/admin', adminRouter); //limiter inside route
app.use('/api/v1/subscriptions', subscriptionRouter); //limiter inside route
app.use('/api/v1/templates', templateRouter); //limiter inside route
app.use('/api/v1/images', imageGallaryRouter); //limiter inside route
app.use('/api/v1/fonts', fontRouter); //limiter inside route
app.use('/api/v1/elements', elementRouter); //limiter inside route
app.use('/api/v1/element-categories', elementCategoryRouter); //limiter inside route
app.use('/api/v1/template-categories', templateCategoryRouter); //limiter inside route
app.use('/api/v1/paid-templates', templatePaidRouter); //limiter inside route
app.use('/api/v1/project', projectRouter); //limiter inside route
app.use('/api/v1/feedback', feedbackRouter); //limiter inside route
app.use('/api/v1/referral', referralRouter); //limiter inside route
app.use('/api/v1/shipments', shipmentRouter); //limiter inside route

app.use('/api/v1/integrations', integrationRouter); //limiter inside route

// Apply Global Error Handling Middleware
app.use(globalErrorHandler);

// Apply 404 Not Found Handling Middleware
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Not Found',
    errorMessages: [
      {
        path: req.originalUrl,
        message: 'API Not Found',
      },
    ],
  });
});

module.exports = app;
