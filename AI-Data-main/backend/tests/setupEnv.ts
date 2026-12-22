// Tests run against a real MongoDB replica set and wipe the database named here.
const uri = process.env.TEST_MONGODB_URI ?? "mongodb://127.0.0.1:27017/humanvoice_test?replicaSet=rs0";
if (!/\/[^/?]*test[^/?]*(\?|$)/.test(uri)) throw new Error("TEST_MONGODB_URI must name a database containing 'test'.");
Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: uri,
  JWT_SECRET: "test-jwt-secret-test-jwt-secret-test",
  SESSION_SECRET: "test-session-secret-test-session-secret",
  ADMIN_EMAIL: "admin@example.org",
  ADMIN_PASSWORD: "correct horse battery",
  CLIENT_URL: "http://localhost:5173",
  START_LIMIT: "100000",
  ANALYTICS_TIMEZONE: "Asia/Dhaka",
});
