const authRoutes = require('./authRoutes');
const chatRoutes = require('./chatRoutes');
const complaintRoutes = require('./complaintRoutes');

function registerRoutes(app) {
  app.use('/api/auth', authRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api', complaintRoutes);
  return app;
}

module.exports = { registerRoutes };
