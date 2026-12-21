const { sequelize } = require('../../config/database');
const { Quotation, QuotationItem, Product, Category, Brand, User } = require('../associations');
const { generateProductQuotationPDF } = require('../../utils/pdf.utils');
const { Op } = require('sequelize');

const MAX_QUOTATION_ITEMS = 50;

const parseOptionalInteger = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number.parseInt(String(value).trim(), 10);
  return Number.isInteger(parsed) ? parsed : null;
};

const normalizeText = (value) => (typeof value === 'string' ? value.trim() : '');

const normalizeLookupKey = (value) => normalizeText(String(value ?? ''))
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

const parsePreciosVolumen = (value) => {
  if (value === undefined || value === null) return null;
  if (Array.isArray(value)) return value;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  return null;
};

const resolveUnitPriceForQuantity = (product, quantity) => {
  let unitPrice = Number(product.precio || 0);
  const preciosVolumen = parsePreciosVolumen(product.precios_volumen);

  if (Array.isArray(preciosVolumen) && preciosVolumen.length > 0) {
    const matchingTier = [...preciosVolumen]
      .filter(tier => Number.isFinite(Number(tier?.min)) && Number.isFinite(Number(tier?.precio)))
      .sort((a, b) => Number(b.min) - Number(a.min))
      .find(tier => quantity >= Number(tier.min));

    if (matchingTier) {
      unitPrice = Number(matchingTier.precio);
    }
  }

  return Number.isFinite(unitPrice) ? unitPrice : 0;
};

const getQuotationWithDetails = (id) => Quotation.findByPk(id, {
  include: [
    {
      model: QuotationItem,
      as: 'items',
      include: [{
        model: Product,
        as: 'product',
        include: [
          { model: Category, as: 'category' },
          { model: Brand, as: 'brand' }
        ]
      }]
    },
    {
      model: User,
      as: 'user',
      attributes: ['id_usuario', 'nombre', 'apellidos', 'email']
    }
  ]
});

// Crear cotización (numeración secuencial 1, 2, 3, ...)
exports.createQuotation = async (req, res) => {
  try {
    const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const normalizedItems = requestedItems
      .map(item => ({
        productId: parseOptionalInteger(item?.product_id ?? item?.productId),
        quantity: Math.max(1, parseOptionalInteger(item?.quantity) || 1)
      }))
      .filter(item => Number.isInteger(item.productId) && item.productId > 0);

    if (normalizedItems.length === 0) {
      return res.status(400).json({ message: 'Agrega al menos un producto a la cotización.' });
    }

    if (normalizedItems.length > MAX_QUOTATION_ITEMS) {
      return res.status(400).json({ message: `La cotización admite hasta ${MAX_QUOTATION_ITEMS} productos.` });
    }

    const productIds = [...new Set(normalizedItems.map(item => item.productId))];
    const products = await Product.findAll({
      where: { id_producto: { [Op.in]: productIds } },
      include: [
        { model: Category, as: 'category' },
        { model: Brand, as: 'brand' }
      ]
    });

    const productMap = new Map(products.map(product => [product.id_producto, product]));
    const items = [];

    for (const item of normalizedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        return res.status(404).json({ message: 'Uno o más productos de la cotización no existen.' });
      }

      const unitPrice = resolveUnitPriceForQuantity(product, item.quantity);
      const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
      items.push({ product, quantity: item.quantity, unitPrice, lineTotal });
    }

    const total = Number(items.reduce((accumulator, item) => accumulator + item.lineTotal, 0).toFixed(2));
    const customerType = normalizeLookupKey(req.body?.customer_type) === 'registered' ? 'registered' : 'occasional';
    const notes = normalizeText(req.body?.notes);

    let userId = null;
    let customer = {
      nombre: normalizeText(req.body?.customer_name) || 'Cliente ocasional',
      email: normalizeText(req.body?.customer_email),
      telefono: normalizeText(req.body?.customer_phone),
      direccion: normalizeText(req.body?.customer_address)
    };

    if (customerType === 'registered') {
      userId = parseOptionalInteger(req.body?.user_id);
      if (userId === null) {
        return res.status(400).json({ message: 'Debes seleccionar un cliente registrado.' });
      }

      const selectedUser = await User.findByPk(userId, {
        attributes: ['id_usuario', 'nombre', 'apellidos', 'email', 'telefono', 'direccion']
      });

      if (!selectedUser) {
        return res.status(404).json({ message: 'Cliente no encontrado.' });
      }

      customer = {
        nombre: `${selectedUser.nombre || ''} ${selectedUser.apellidos || ''}`.trim() || selectedUser.email,
        email: selectedUser.email || '',
        telefono: selectedUser.telefono || '',
        direccion: selectedUser.direccion || ''
      };
    }

    const quotationId = await sequelize.transaction(async (transaction) => {
      const maxNumber = await Quotation.max('numero', { transaction });
      const nextNumber = (Number.isFinite(Number(maxNumber)) ? Number(maxNumber) : 0) + 1;

      const created = await Quotation.create({
        numero: nextNumber,
        cliente_tipo: customerType,
        usuario_id: userId,
        cliente_nombre: customer.nombre,
        cliente_email: customer.email || null,
        cliente_telefono: customer.telefono || null,
        cliente_direccion: customer.direccion || null,
        total,
        notas: notes || null,
        generado_por: req.user?.nombre || req.user?.email || 'Administrador',
        estado: 'emitida'
      }, { transaction });

      await QuotationItem.bulkCreate(
        items.map(item => ({
          cotizacion_id: created.id_cotizacion,
          producto_id: item.product.id_producto,
          cantidad: item.quantity,
          precio_unitario: item.unitPrice,
          subtotal: item.lineTotal
        })),
        { transaction }
      );

      return created.id_cotizacion;
    });

    const quotation = await getQuotationWithDetails(quotationId);
    res.status(201).json(quotation);
  } catch (error) {
    console.error('Error creating quotation:', error);
    res.status(500).json({ message: 'Error al crear la cotización', error: error.message });
  }
};

// Actualizar cotización existente (agregar/quitar productos y editar datos)
exports.updateQuotation = async (req, res) => {
  try {
    const quotation = await Quotation.findByPk(req.params.id);
    if (!quotation) {
      return res.status(404).json({ message: 'Cotización no encontrada' });
    }

    const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const normalizedItems = requestedItems
      .map(item => ({
        productId: parseOptionalInteger(item?.product_id ?? item?.productId),
        quantity: Math.max(1, parseOptionalInteger(item?.quantity) || 1)
      }))
      .filter(item => Number.isInteger(item.productId) && item.productId > 0);

    if (normalizedItems.length === 0) {
      return res.status(400).json({ message: 'Agrega al menos un producto a la cotización.' });
    }

    if (normalizedItems.length > MAX_QUOTATION_ITEMS) {
      return res.status(400).json({ message: `La cotización admite hasta ${MAX_QUOTATION_ITEMS} productos.` });
    }

    const productIds = [...new Set(normalizedItems.map(item => item.productId))];
    const products = await Product.findAll({
      where: { id_producto: { [Op.in]: productIds } },
      include: [
        { model: Category, as: 'category' },
        { model: Brand, as: 'brand' }
      ]
    });

    const productMap = new Map(products.map(product => [product.id_producto, product]));
    const items = [];

    for (const item of normalizedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        return res.status(404).json({ message: 'Uno o más productos de la cotización no existen.' });
      }

      const unitPrice = resolveUnitPriceForQuantity(product, item.quantity);
      const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
      items.push({ product, quantity: item.quantity, unitPrice, lineTotal });
    }

    const total = Number(items.reduce((accumulator, item) => accumulator + item.lineTotal, 0).toFixed(2));
    const customerType = normalizeLookupKey(req.body?.customer_type) === 'registered' ? 'registered' : 'occasional';
    const notes = normalizeText(req.body?.notes);

    let userId = null;
    let customer = {
      nombre: normalizeText(req.body?.customer_name) || 'Cliente ocasional',
      email: normalizeText(req.body?.customer_email),
      telefono: normalizeText(req.body?.customer_phone),
      direccion: normalizeText(req.body?.customer_address)
    };

    if (customerType === 'registered') {
      userId = parseOptionalInteger(req.body?.user_id);
      if (userId === null) {
        return res.status(400).json({ message: 'Debes seleccionar un cliente registrado.' });
      }

      const selectedUser = await User.findByPk(userId, {
        attributes: ['id_usuario', 'nombre', 'apellidos', 'email', 'telefono', 'direccion']
      });

      if (!selectedUser) {
        return res.status(404).json({ message: 'Cliente no encontrado.' });
      }

      customer = {
        nombre: `${selectedUser.nombre || ''} ${selectedUser.apellidos || ''}`.trim() || selectedUser.email,
        email: selectedUser.email || '',
        telefono: selectedUser.telefono || '',
        direccion: selectedUser.direccion || ''
      };
    }

    await sequelize.transaction(async (transaction) => {
      await quotation.update({
        cliente_tipo: customerType,
        usuario_id: userId,
        cliente_nombre: customer.nombre,
        cliente_email: customer.email || null,
        cliente_telefono: customer.telefono || null,
        cliente_direccion: customer.direccion || null,
        total,
        notas: notes || null
      }, { transaction });

      await QuotationItem.destroy({ where: { cotizacion_id: quotation.id_cotizacion }, transaction });
      await QuotationItem.bulkCreate(
        items.map(item => ({
          cotizacion_id: quotation.id_cotizacion,
          producto_id: item.product.id_producto,
          cantidad: item.quantity,
          precio_unitario: item.unitPrice,
          subtotal: item.lineTotal
        })),
        { transaction }
      );
    });

    const updated = await getQuotationWithDetails(quotation.id_cotizacion);
    res.json(updated);
  } catch (error) {
    console.error('Error updating quotation:', error);
    res.status(500).json({ message: 'Error al actualizar la cotización', error: error.message });
  }
};

// Listar cotizaciones con filtros y paginación
exports.getQuotations = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, startDate, endDate, estado } = req.query;
    const offset = (page - 1) * limit;

    const where = {};

    if (estado) where.estado = estado;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt[Op.gte] = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt[Op.lte] = end;
      }
    }

    if (search) {
      where[Op.or] = [
        { cliente_nombre: { [Op.like]: `%${search}%` } },
        { cliente_email: { [Op.like]: `%${search}%` } },
        { generado_por: { [Op.like]: `%${search}%` } }
      ];
    }

    const { count, rows } = await Quotation.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['numero', 'DESC']],
      include: [{
        model: QuotationItem,
        as: 'items',
        include: [{
          model: Product,
          as: 'product',
          attributes: ['id_producto', 'nombre', 'codigo_sku']
        }]
      }],
      distinct: true
    });

    res.json({
      total: count,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      quotations: rows
    });
  } catch (error) {
    console.error('Error fetching quotations:', error);
    res.status(500).json({ message: 'Error al obtener las cotizaciones', error: error.message });
  }
};

exports.getQuotationById = async (req, res) => {
  try {
    const quotation = await getQuotationWithDetails(req.params.id);
    if (!quotation) {
      return res.status(404).json({ message: 'Cotización no encontrada' });
    }
    res.json(quotation);
  } catch (error) {
    console.error('Error fetching quotation:', error);
    res.status(500).json({ message: 'Error al obtener la cotización', error: error.message });
  }
};

exports.downloadQuotationPDF = async (req, res) => {
  try {
    const quotation = await getQuotationWithDetails(req.params.id);
    if (!quotation) {
      return res.status(404).json({ message: 'Cotización no encontrada' });
    }

    const pdfBuffer = await generateProductQuotationPDF(quotation, quotation.items);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Cotizacion-${quotation.numero}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Error generating quotation PDF:', error);
    res.status(500).json({ message: 'Error al generar el PDF de la cotización', error: error.message });
  }
};

exports.deleteQuotation = async (req, res) => {
  try {
    const quotation = await Quotation.findByPk(req.params.id);
    if (!quotation) {
      return res.status(404).json({ message: 'Cotización no encontrada' });
    }

    await sequelize.transaction(async (transaction) => {
      await QuotationItem.destroy({ where: { cotizacion_id: quotation.id_cotizacion }, transaction });
      await quotation.destroy({ transaction });
    });

    res.json({ message: 'Cotización eliminada' });
  } catch (error) {
    console.error('Error deleting quotation:', error);
    res.status(500).json({ message: 'Error al eliminar la cotización', error: error.message });
  }
};
