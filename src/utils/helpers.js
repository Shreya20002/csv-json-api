function deepSet(obj, path, value) {
  const keys = path.split('.');
  let current = obj;

  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      current[key] = value.trim();
    } else {
      current[key] = current[key] || {};
      current = current[key];
    }
  });

  return obj;
}

function calculateAgeDistribution(users) {
  const groups = { '<20': 0, '20-40': 0, '40-60': 0, '60+': 0 };

  users.forEach(u => {
    if (u.age < 20) groups['<20']++;
    else if (u.age >= 20 && u.age < 40) groups['20-40']++;
    else if (u.age >= 40 && u.age < 60) groups['40-60']++;
    else groups['60+']++;
  });

  const total = users.length;
  const distribution = {};
  for (let key in groups) {
    const pct = total === 0 ? 0 : (groups[key] / total) * 100;
    distribution[key] = Number(pct.toFixed(2));
  }

  return distribution;
}

module.exports = { deepSet, calculateAgeDistribution };
