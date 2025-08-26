const mongoose = require('mongoose');

const dataSchema = new mongoose.Schema({
  subgroupId: String,
  values: [Number],
  date: String,
  productionNumber: String,
  variable: String,
  specificVariable: String,
  productionType: String,
  parameter: String
}, { timestamps: true });

const DataModel = mongoose.model('Data', dataSchema);

module.exports = DataModel;
