import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../catalog/product.view.js';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';
import { TaxRate } from './tax-rate.view.js';

@Module({
  imports: [TypeOrmModule.forFeature([Product, TaxRate])],
  controllers: [CartController],
  providers: [CartService],
})
export class CartModule {}
