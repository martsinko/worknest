import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { User, Location } from '../../models/index.js';
import { signToken, publicUser } from '../../middleware/apiAuth.js';

export async function login(req, res, next) {
  try {
    const email = String(req.body.email || req.body.Email || '').trim();
    const password = String(req.body.password || req.body.Password || '');

    if (!email || !password) {
      return res.status(422).json({
        error: 'Помилка валідації даних',
        details: {
          ...(email ? {} : { email: 'Email є обов’язковим' }),
          ...(password ? {} : { password: 'Пароль є обов’язковим' })
        }
      });
    }

    const user = await User.findOne({
      where: { Email: { [Op.iLike]: email } },
      include: [{ model: Location, as: 'ManagerLocation' }]
    });
    if (!user || !(await bcrypt.compare(password, user.PasswordHash))) {
      return res.status(401).json({ error: 'Невірний email або пароль' });
    }

    return res.json({
      token: signToken(user),
      tokenType: 'Bearer',
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
      user: publicUser(user)
    });
  } catch (error) {
    next(error);
  }
}

export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}
