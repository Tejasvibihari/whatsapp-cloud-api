const env = {
  port: process.env.PORT || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri:
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/whatsapp-cloud-platform',
  jwtSuperAdminSecret:
    process.env.JWT_SUPER_ADMIN_SECRET || 'dev_super_admin_secret',
  jwtAdminSecret: process.env.JWT_ADMIN_SECRET || 'dev_admin_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  nodeEnv: process.env.NODE_ENV || 'development',
};

module.exports = env;
