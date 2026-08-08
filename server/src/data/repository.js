import crypto from 'crypto';
import { models } from '../models/index.js';

const collections = new Map();
const matches = (item, filter = {}) => Object.entries(filter).every(([key, value]) => item[key] === value);

function getCollection(name) {
  if (!collections.has(name)) collections.set(name, []);
  return collections.get(name);
}

const normalize = (record) => {
  if (!record) return null;
  const data = record.toObject ? record.toObject() : record;
  const { _id, __v, ...rest } = data;
  return { ...rest, id: data.id || _id?.toString() };
};

const mongoFilter = (filter = {}) => {
  const { id, ...rest } = filter;
  return id === undefined ? rest : { ...rest, _id: id };
};

export const repository = {
  mode: 'memory',
  setMode(mode) { this.mode = mode; },
  async getAll(collection, filter = {}, sort = {}) {
    if (this.mode === 'mongo') return (await models[collection].find(mongoFilter(filter)).sort(sort).lean()).map(normalize);
    const entries = getCollection(collection).filter((item) => matches(item, filter));
    const [sortEntry] = Object.entries(sort);
    const [key, direction] = sortEntry || [];
    return key ? entries.sort((a, b) => (a[key] > b[key] ? 1 : -1) * (direction < 0 ? -1 : 1)) : entries;
  },
  async getById(collection, id) {
    if (this.mode === 'mongo') return normalize(await models[collection].findById(id).lean());
    return getCollection(collection).find((item) => item.id === id) || null;
  },
  async getOne(collection, filter) {
    if (this.mode === 'mongo') return normalize(await models[collection].findOne(mongoFilter(filter)).lean());
    return getCollection(collection).find((item) => matches(item, filter)) || null;
  },
  async create(collection, data) {
    if (this.mode === 'mongo') return normalize(await models[collection].create(data));
    const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...data };
    getCollection(collection).push(record);
    return record;
  },
  async updateById(collection, id, updates) {
    if (this.mode === 'mongo') return normalize(await models[collection].findByIdAndUpdate(id, updates, { new: true }).lean());
    const record = await this.getById(collection, id);
    if (!record) return null;
    Object.assign(record, updates, { updatedAt: new Date().toISOString() });
    return record;
  },
  async upsert(collection, filter, createData, updateData) {
    const existing = await this.getOne(collection, filter);
    return existing ? this.updateById(collection, existing.id, updateData) : this.create(collection, { ...filter, ...createData });
  },
  async deleteById(collection, id) {
    if (this.mode === 'mongo') return normalize(await models[collection].findByIdAndDelete(id).lean());
    const entries = getCollection(collection);
    const index = entries.findIndex((item) => item.id === id);
    return index === -1 ? null : entries.splice(index, 1)[0];
  },
  async deleteWhere(collection, filter) {
    if (this.mode === 'mongo') return (await models[collection].deleteMany(mongoFilter(filter))).deletedCount;
    const entries = getCollection(collection);
    const deleted = entries.filter((item) => matches(item, filter));
    collections.set(collection, entries.filter((item) => !matches(item, filter)));
    return deleted.length;
  },
  async count(collection, filter = {}) {
    if (this.mode === 'mongo') return models[collection].countDocuments(mongoFilter(filter));
    return (await this.getAll(collection, filter)).length;
  }
};
