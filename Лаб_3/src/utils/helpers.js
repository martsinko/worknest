/* Спільні обчислення для контролерів */

export function toPlain(model) {
  if (!model) return null;
  return typeof model.get === 'function' ? model.get({ plain: true }) : model;
}

export function toPlainList(models) {
  return models.map(toPlain);
}

export function averageRating(reviews = []) {
  if (!reviews.length) return null;
  const sum = reviews.reduce((acc, review) => acc + Number(review.Rating || 0), 0);
  return Math.round((sum / reviews.length) * 10) / 10;
}

export function stars(rating) {
  const value = Math.round(Number(rating) || 0);
  return '★★★★★'.slice(0, value) + '☆☆☆☆☆'.slice(0, 5 - value);
}
