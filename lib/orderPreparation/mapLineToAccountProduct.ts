import type { AccountDetailedProductLine } from '@/components/AccountProductList/AccountDetailedProductRow';
import type { OrderPreparationLineApi } from './types';

function lineIncotermLabel(line: OrderPreparationLineApi): string {
  const incoterm = line.incoterm ?? (line.currency === 'CNY' ? 'EXW' : 'DDP');
  return incoterm === 'EXW' ? 'EXW ¥' : 'DDP ₽';
}

export function mapOrderLineToAccountProduct(line: OrderPreparationLineApi): AccountDetailedProductLine {
  return {
    id: line.id,
    name: line.name,
    price: line.price,
    metaRows: [{ label: 'Условие', value: lineIncotermLabel(line) }, ...line.metaRows],
  };
}
