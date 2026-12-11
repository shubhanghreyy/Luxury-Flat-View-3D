const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const AppError = require('../utils/AppError');
const { signToken } = require('../middleware/auth');

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const [user] = await query('SELECT * FROM users WHERE email = ?', [email]);
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  res.json({
    token: signToken(user),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
};

exports.me = async (req, res) => {
  const [user] = await query('SELECT id, name, email, role FROM users WHERE id = ?', [
    req.user.sub,
  ]);
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'User no longer exists');
  res.json({ user });
};
