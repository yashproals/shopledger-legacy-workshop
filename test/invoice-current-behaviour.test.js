'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

function makeOrder(items, coupon) {
  const totals = pricing.computeTotals(items, coupon || '');
  return {
    id: 9001,
    date: '05/12/2026',
    status: 'completed',
    customer: 'In-memory customer',
    paymentMode: 'cash',
    items: items,
    coupon: coupon || '',
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('invoice uses the HSN slab when the order line has no gstRate', function () {
  const order = makeOrder([
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, qty: 1 }
  ]);
  const figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    { tax: order.tax, total: order.total },
    { tax: 5, total: 105 }
  );
  assert.deepEqual(
    { lineRate: figures.rows[0].gstPercent, tax: figures.tax, cgst: figures.cgst, sgst: figures.sgst, total: figures.total },
    { lineRate: 5, tax: 5, cgst: 2.5, sgst: 2.5, total: 105 }
  );
});

test('invoice matches the checkout SAVE10 discount and GST calculation', function () {
  const order = makeOrder([
    { id: 9, sku: 'BEV-001', name: 'Tea', hsn: '0902', price: 2000, qty: 1 }
  ], 'SAVE10');
  const figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    { discount: order.discount, tax: order.tax, total: order.total },
    { discount: 150, tax: 333, total: 2183 }
  );
  assert.deepEqual(
    { discount: figures.discount, tax: figures.tax, cgst: figures.cgst, sgst: figures.sgst, total: figures.total },
    { discount: 150, tax: 333, cgst: 166.5, sgst: 166.5, total: 2183 }
  );
});

test('GST reconciliation matches the HSN-only invoice using in-memory data', function () {
  const order = makeOrder([
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, qty: 1 }
  ]);
  const result = reports.getGstReconciliation({ orders: [order] });

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.deepEqual(
    { invoiceTax: result.rows[0].invoiceTax, invoiceTotal: result.rows[0].invoiceTotal, delta: result.rows[0].delta, matched: result.rows[0].matched },
    { invoiceTax: 5, invoiceTotal: 105, delta: 0, matched: true }
  );
});
