import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { User, Location } from '../models/index.js';

export function configurePassport() {
  passport.use(
    new LocalStrategy(
      { usernameField: 'email', passwordField: 'password' },
      async (email, password, done) => {
        try {
          const user = await User.findOne({
            where: { Email: { [Op.iLike]: String(email || '').trim() } }
          });

          if (!user) {
            return done(null, false, { message: 'Користувача з такою поштою не знайдено' });
          }

          const matches = await bcrypt.compare(String(password || ''), user.PasswordHash);
          if (!matches) {
            return done(null, false, { message: 'Невірний пароль' });
          }

          return done(null, user);
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  passport.serializeUser((user, done) => done(null, user.UserID));

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findByPk(id, {
        include: [{ model: Location, as: 'ManagerLocation' }]
      });
      done(null, user || false);
    } catch (error) {
      done(error);
    }
  });
}

export default passport;
