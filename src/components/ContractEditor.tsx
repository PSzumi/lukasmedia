'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { VAT_RATE } from '@/lib/constants';
import { t } from '@/lib/i18n';
import type { Contract, ContractItem } from '@/lib/supabase';

interface CatalogProduct {
  id: string;
  name: string;
  category: string;
  type: 'Rental' | 'Sale';
  unit_price: number;
  weight_kg: number | null;
}

interface ContractEditorProps {
  contract: Contract;
  onSave: (updates: Partial<Contract>) => Promise<void>;
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
}

const EMPTY_ITEM: ContractItem = {
  name: '',
  category: '',
  type: 'Rental',
  quantity: 1,
  days: 1,
  unit_price: 0,
  total: 0,
};

export default function ContractEditor({
  contract,
  onSave,
  onApprove,
  onReject,
}: ContractEditorProps) {
  const [formData, setFormData] = useState({
    client_name: contract.client_name,
    event_name: contract.event_name || contract.product || '',
    client_address: contract.client_address || '',
    client_nip: contract.client_nip || '',
    client_phone: contract.client_phone || '',
    client_designation: contract.client_designation || '',
    delivery_address: contract.delivery_address || '',
    offer_valid_until: contract.offer_valid_until || '',
    date_start: contract.date_start,
    time_start: contract.time_start || '',
    date_end: contract.date_end,
    time_end: contract.time_end || '',
    equipment_value: contract.equipment_value?.toString() || '',
    equipment_weight: contract.equipment_weight?.toString() || '',
    net_rental: contract.net_rental?.toString() || '',
    net_sales: contract.net_sales?.toString() || '',
    service_fees: contract.service_fees?.toString() || '0',
    net_total: contract.net_total?.toString() || '',
    tax_total: contract.tax_total?.toString() || '',
    gross_total: contract.gross_total?.toString() || '',
  });
  const [items, setItems] = useState<ContractItem[]>(contract.items || []);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [showItems, setShowItems] = useState((contract.items || []).length > 0);

  // Product catalog picker
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogCategories, setCatalogCategories] = useState<string[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([]);
  const [catalogCategory, setCatalogCategory] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Re-sync form when contract prop changes
  useEffect(() => {
    setFormData({
      client_name: contract.client_name,
      event_name: contract.event_name || contract.product || '',
      client_address: contract.client_address || '',
      client_nip: contract.client_nip || '',
      client_phone: contract.client_phone || '',
      client_designation: contract.client_designation || '',
      delivery_address: contract.delivery_address || '',
      offer_valid_until: contract.offer_valid_until || '',
      date_start: contract.date_start,
      time_start: contract.time_start || '',
      date_end: contract.date_end,
      time_end: contract.time_end || '',
      equipment_value: contract.equipment_value?.toString() || '',
      equipment_weight: contract.equipment_weight?.toString() || '',
      net_rental: contract.net_rental?.toString() || '',
      net_sales: contract.net_sales?.toString() || '',
      service_fees: contract.service_fees?.toString() || '0',
      net_total: contract.net_total?.toString() || '',
      tax_total: contract.tax_total?.toString() || '',
      gross_total: contract.gross_total?.toString() || '',
    });
    setItems(contract.items || []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contract.id, contract.updated_at]);

  // Auto-calculate pricing from items
  const recalculate = useCallback((currentItems: ContractItem[], currentServiceFees: string) => {
    const rentalTotal = currentItems.filter(i => i.type === 'Rental').reduce((s, i) => s + i.total, 0);
    const salesTotal = currentItems.filter(i => i.type === 'Sale').reduce((s, i) => s + i.total, 0);
    const fees = parseFloat(currentServiceFees) || 0;
    const netTotal = rentalTotal + salesTotal + fees;
    const taxTotal = Math.round(netTotal * VAT_RATE * 100) / 100;
    const grossTotal = Math.round((netTotal + taxTotal) * 100) / 100;
    const equipValue = currentItems.reduce((s, i) => s + (i.quantity * i.unit_price), 0);

    setFormData(prev => ({
      ...prev,
      net_rental: rentalTotal.toFixed(2),
      net_sales: salesTotal.toFixed(2),
      net_total: netTotal.toFixed(2),
      tax_total: taxTotal.toFixed(2),
      gross_total: grossTotal.toFixed(2),
      equipment_value: equipValue.toFixed(2),
    }));
  }, []);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (field === 'service_fees') {
      recalculate(items, value);
    }
  };

  const handleItemChange = (index: number, field: keyof ContractItem, value: string | number) => {
    setItems(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      // Auto-calculate item total
      if (['quantity', 'days', 'unit_price'].includes(field)) {
        updated[index].total = Math.round(updated[index].quantity * updated[index].days * updated[index].unit_price * 100) / 100;
      }
      recalculate(updated, formData.service_fees);
      return updated;
    });
  };

  const addItem = () => {
    setItems(prev => [...prev, { ...EMPTY_ITEM }]);
    setShowItems(true);
  };

  const removeItem = (index: number) => {
    setItems(prev => {
      const updated = prev.filter((_, i) => i !== index);
      recalculate(updated, formData.service_fees);
      return updated;
    });
  };

  // Product catalog functions
  const loadCategories = async () => {
    try {
      const res = await fetch('/api/products/categories');
      if (res.ok) {
        const data = await res.json();
        setCatalogCategories(data);
      }
    } catch {
      // ignore
    }
  };

  const loadProducts = async (query: string, category: string) => {
    setCatalogLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      else if (category) params.set('category', category);
      const res = await fetch(`/api/products?${params}`);
      if (res.ok) {
        setCatalogProducts(await res.json());
      }
    } catch {
      // ignore
    } finally {
      setCatalogLoading(false);
    }
  };

  const handleOpenCatalog = () => {
    setShowCatalog(true);
    loadCategories();
    loadProducts('', '');
  };

  const handleCatalogSearch = (value: string) => {
    setCatalogSearch(value);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      loadProducts(value, value ? '' : catalogCategory);
    }, 300);
  };

  const handleCatalogCategory = (value: string) => {
    setCatalogCategory(value);
    setCatalogSearch('');
    loadProducts('', value);
  };

  const addFromCatalog = (product: CatalogProduct) => {
    const newItem: ContractItem = {
      name: product.name,
      category: product.category,
      type: product.type,
      quantity: 1,
      days: 1,
      unit_price: product.unit_price,
      total: product.unit_price,
    };
    setItems(prev => {
      const updated = [...prev, newItem];
      recalculate(updated, formData.service_fees);
      return updated;
    });
    setShowItems(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        client_name: formData.client_name,
        event_name: formData.event_name,
        product: formData.event_name, // backwards compat
        client_address: formData.client_address || null,
        client_nip: formData.client_nip || null,
        client_phone: formData.client_phone || null,
        client_designation: formData.client_designation || null,
        delivery_address: formData.delivery_address || null,
        offer_valid_until: formData.offer_valid_until || null,
        date_start: formData.date_start,
        time_start: formData.time_start || null,
        date_end: formData.date_end,
        time_end: formData.time_end || null,
        amount: parseFloat(formData.gross_total) || 0,
        items,
        equipment_value: parseFloat(formData.equipment_value) || null,
        equipment_weight: parseFloat(formData.equipment_weight) || null,
        net_rental: parseFloat(formData.net_rental) || null,
        net_sales: parseFloat(formData.net_sales) || null,
        service_fees: parseFloat(formData.service_fees) || null,
        net_total: parseFloat(formData.net_total) || null,
        tax_total: parseFloat(formData.tax_total) || null,
        gross_total: parseFloat(formData.gross_total) || null,
      } as Partial<Contract>);
    } catch {
      alert(t['error.saveFailed']);
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    try {
      await onApprove();
    } catch {
      alert(t['error.approveFailed']);
    } finally {
      setApproving(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm';
  const labelCls = 'block text-sm font-medium text-gray-700 mb-1';

  return (
    <div className="bg-white shadow rounded-lg p-6 space-y-6">
      <h2 className="text-lg font-semibold">{t['section.editContract']}</h2>

      {/* Client info */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{t['section.client']}</h3>
        <div>
          <label className={labelCls}>{t['label.clientName']}</label>
          <input type="text" value={formData.client_name} onChange={e => handleChange('client_name', e.target.value)} maxLength={200} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>{t['label.clientAddress']}</label>
          <input type="text" value={formData.client_address} onChange={e => handleChange('client_address', e.target.value)} maxLength={500} className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t['label.clientNip']}</label>
            <input type="text" value={formData.client_nip} onChange={e => handleChange('client_nip', e.target.value)} maxLength={20} className={inputCls} placeholder={t['placeholder.optional']} />
          </div>
          <div>
            <label className={labelCls}>{t['label.clientDesignation']}</label>
            <input type="text" value={formData.client_designation} onChange={e => handleChange('client_designation', e.target.value)} className={inputCls} placeholder={t['placeholder.optional']} />
          </div>
        </div>
        <div>
          <label className={labelCls}>{t['label.clientPhone']}</label>
          <input type="tel" value={formData.client_phone} onChange={e => handleChange('client_phone', e.target.value)} maxLength={15} className={inputCls} placeholder={t['placeholder.phoneExample']} />
        </div>
      </div>

      {/* Event & rental period */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{t['section.event']}</h3>
        <div>
          <label className={labelCls}>{t['label.eventName']}</label>
          <input type="text" value={formData.event_name} onChange={e => handleChange('event_name', e.target.value)} maxLength={200} className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t['label.dateStart']}</label>
            <input type="date" value={formData.date_start} onChange={e => handleChange('date_start', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t['label.timeStart']}</label>
            <input type="time" value={formData.time_start} onChange={e => handleChange('time_start', e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t['label.dateEnd']}</label>
            <input type="date" value={formData.date_end} onChange={e => handleChange('date_end', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t['label.timeEnd']}</label>
            <input type="time" value={formData.time_end} onChange={e => handleChange('time_end', e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t['label.deliveryAddress']}</label>
            <input type="text" value={formData.delivery_address} onChange={e => handleChange('delivery_address', e.target.value)} className={inputCls} placeholder={t['placeholder.optional']} />
          </div>
          <div>
            <label className={labelCls}>{t['label.offerValidUntil']}</label>
            <input type="date" value={formData.offer_valid_until} onChange={e => handleChange('offer_valid_until', e.target.value)} className={inputCls} />
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{t['section.items']}</h3>
          <button onClick={() => setShowItems(!showItems)} className="text-xs text-blue-600 hover:text-blue-800">
            {showItems ? t['button.collapse'] : t['button.expand']} ({items.length})
          </button>
        </div>

        {showItems && (
          <div className="space-y-2">
            {items.map((item, i) => (
              <div key={i} className="border border-gray-200 rounded-md p-3 space-y-2 bg-gray-50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-500">Pozycja {i + 1}</span>
                  <button onClick={() => removeItem(i)} className="text-xs text-red-600 hover:text-red-800">{t['button.delete']}</button>
                </div>
                <input type="text" placeholder={t['placeholder.itemName']} value={item.name} onChange={e => handleItemChange(i, 'name', e.target.value)} className={inputCls} />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder={t['label.category']} value={item.category} onChange={e => handleItemChange(i, 'category', e.target.value)} className={inputCls} />
                  <select value={item.type} onChange={e => handleItemChange(i, 'type', e.target.value)} className={inputCls}>
                    <option value="Rental">{t['type.rental']}</option>
                    <option value="Sale">{t['type.sale']}</option>
                  </select>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="text-xs text-gray-500">{t['label.quantity']}</label>
                    <input type="number" min="1" value={item.quantity} onChange={e => handleItemChange(i, 'quantity', parseFloat(e.target.value) || 0)} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">{t['label.days']}</label>
                    <input type="number" min="1" value={item.days} onChange={e => handleItemChange(i, 'days', parseFloat(e.target.value) || 0)} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">{t['label.unitPrice']}</label>
                    <input type="number" min="0" step="0.01" value={item.unit_price} onChange={e => handleItemChange(i, 'unit_price', parseFloat(e.target.value) || 0)} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">{t['label.total']}</label>
                    <input type="number" value={item.total} readOnly className={`${inputCls} bg-gray-100`} />
                  </div>
                </div>
              </div>
            ))}
            <div className="flex gap-2">
              <button onClick={addItem} className="flex-1 px-3 py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded-md hover:bg-blue-50">
                {t['button.addItem']}
              </button>
              <button onClick={handleOpenCatalog} className="flex-1 px-3 py-2 text-sm text-green-600 border border-dashed border-green-300 rounded-md hover:bg-green-50">
                {t['button.addFromCatalog']}
              </button>
            </div>
          </div>
        )}

        {!showItems && (
          <div className="flex gap-2">
            <button onClick={addItem} className="flex-1 px-3 py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded-md hover:bg-blue-50">
              + Dodaj pozycję
            </button>
            <button onClick={handleOpenCatalog} className="flex-1 px-3 py-2 text-sm text-green-600 border border-dashed border-green-300 rounded-md hover:bg-green-50">
              + Dodaj z katalogu
            </button>
          </div>
        )}

        {/* Product catalog picker */}
        {showCatalog && (
          <div className="border border-green-200 rounded-md p-3 bg-green-50 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-green-800">{t['section.productCatalog']}</span>
              <button onClick={() => setShowCatalog(false)} className="text-xs text-gray-500 hover:text-gray-700">{t['button.close']}</button>
            </div>
            <div className="flex gap-2">
              <select
                value={catalogCategory}
                onChange={e => handleCatalogCategory(e.target.value)}
                className="px-2 py-1.5 border border-gray-300 rounded-md text-sm flex-shrink-0"
              >
                <option value="">{t['section.allCategories']}</option>
                {catalogCategories.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder={t['placeholder.search']}
                value={catalogSearch}
                onChange={e => handleCatalogSearch(e.target.value)}
                className="flex-1 px-2 py-1.5 border border-gray-300 rounded-md text-sm"
              />
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {catalogLoading && <p className="text-xs text-gray-500 text-center py-2">{t['loading.generic']}</p>}
              {!catalogLoading && catalogProducts.length === 0 && (
                <p className="text-xs text-gray-500 text-center py-2">{t['message.noProducts']}</p>
              )}
              {!catalogLoading && catalogProducts.map(p => (
                <div key={p.id} className="flex items-center justify-between bg-white rounded px-2 py-1.5 text-sm">
                  <div>
                    <span className="font-medium">{p.name}</span>
                    <span className="text-gray-400 ml-2">{p.category}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-gray-600 text-xs">{p.unit_price.toFixed(2)} zł</span>
                    <button
                      onClick={() => addFromCatalog(p)}
                      className="px-2 py-0.5 text-xs bg-green-600 text-white rounded hover:bg-green-700"
                    >
                      {t['button.add']}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Pricing summary */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{t['section.pricingSummary']}</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t['label.equipmentValue']}</label>
            <input type="number" step="0.01" value={formData.equipment_value} readOnly className={`${inputCls} bg-gray-100`} />
          </div>
          <div>
            <label className={labelCls}>{t['label.equipmentWeight']}</label>
            <input type="number" step="0.01" value={formData.equipment_weight} onChange={e => handleChange('equipment_weight', e.target.value)} className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>{t['label.netRental']}</label>
            <input type="number" step="0.01" value={formData.net_rental} readOnly className={`${inputCls} bg-gray-100`} />
          </div>
          <div>
            <label className={labelCls}>{t['label.netSales']}</label>
            <input type="number" step="0.01" value={formData.net_sales} readOnly className={`${inputCls} bg-gray-100`} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>{t['label.serviceFees']}</label>
            <input type="number" step="0.01" value={formData.service_fees} onChange={e => handleChange('service_fees', e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t['label.netTotal']}</label>
            <input type="number" step="0.01" value={formData.net_total} readOnly className={`${inputCls} bg-gray-100`} />
          </div>
          <div>
            <label className={labelCls}>{t['label.taxRate']}</label>
            <input type="number" step="0.01" value={formData.tax_total} readOnly className={`${inputCls} bg-gray-100`} />
          </div>
        </div>
        <div>
          <label className={`${labelCls} font-bold`}>{t['label.grossTotal']}</label>
          <input type="number" step="0.01" value={formData.gross_total} readOnly className={`${inputCls} bg-gray-100 font-bold`} />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-3">
        <button onClick={handleSave} disabled={saving} className="w-full px-4 py-2 text-sm font-medium text-white bg-gray-600 rounded-md hover:bg-gray-700 disabled:opacity-50">
          {saving ? t['button.saving'] : t['button.saveAndRegenerate']}
        </button>
        <button onClick={handleApprove} disabled={approving} className="w-full px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 disabled:opacity-50">
          {approving ? t['button.approving'] : t['button.approveAndSend']}
        </button>
        <button onClick={onReject} className="w-full px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-md hover:bg-red-50">
          {t['button.rejectContract']}
        </button>
      </div>
    </div>
  );
}
