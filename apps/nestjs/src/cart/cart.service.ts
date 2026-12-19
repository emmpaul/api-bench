import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Product } from '../catalog/product.view.js';
import { CoreProcedures } from '../database/core-procedures.js';
import { refusalFor } from '../http/outcome-refusal.js';
import type { Session } from '../sessions/session.guard.js';
import { priceCart } from './cart-pricing.js';
import type { CartRequestLine } from './cart.schemas.js';
import { TaxRate } from './tax-rate.view.js';

@Injectable()
export class CartService {
  constructor(
    private readonly procedures: CoreProcedures,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    @InjectRepository(TaxRate) private readonly taxRates: Repository<TaxRate>,
  ) {}

  async replace(session: Session, requested: CartRequestLine[]) {
    const { outcome } = await this.procedures.saveCart(
      session.token,
      JSON.stringify(requested),
    );
    if (outcome !== 'ok') {
      throw refusalFor(outcome);
    }
    const lines = requested.length
      ? await this.readLines(session.catalogId, requested)
      : [];
    if (lines.length !== requested.length) {
      throw refusalFor('product_unavailable');
    }
    const rates = await this.taxRates.find({ order: { position: 'ASC' } });
    return priceCart(lines, rates, session.balance);
  }

  private async readLines(catalogId: number, requested: CartRequestLine[]) {
    const quantities = new Map(
      requested.map(({ productId, quantity }) => [productId, quantity]),
    );
    const products = await this.products.find({
      select: { id: true, name: true, price: true },
      where: { catalogId, lang: 'fr', id: In([...quantities.keys()]) },
      order: { id: 'ASC' },
    });
    return products.map(({ id, name, price }) => ({
      productId: id,
      name,
      quantity: quantities.get(id)!,
      unitPrice: price,
    }));
  }
}
