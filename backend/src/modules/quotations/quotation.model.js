const { DataTypes } = require('sequelize');
const { sequelize } = require('../../config/database');

const Quotation = sequelize.define('Quotation', {
  id_cotizacion: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  numero: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
    comment: 'Numeración secuencial de la cotización (1, 2, 3, ...)'
  },
  cliente_tipo: {
    type: DataTypes.ENUM('occasional', 'registered'),
    allowNull: false,
    defaultValue: 'occasional'
  },
  usuario_id: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  cliente_nombre: {
    type: DataTypes.STRING,
    allowNull: false
  },
  cliente_email: {
    type: DataTypes.STRING,
    allowNull: true
  },
  cliente_telefono: {
    type: DataTypes.STRING,
    allowNull: true
  },
  cliente_direccion: {
    type: DataTypes.STRING,
    allowNull: true
  },
  total: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  notas: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  generado_por: {
    type: DataTypes.STRING,
    allowNull: true
  },
  estado: {
    type: DataTypes.ENUM('emitida', 'anulada'),
    allowNull: false,
    defaultValue: 'emitida'
  }
}, {
  tableName: 'cotizaciones',
  underscored: true
});

module.exports = Quotation;
