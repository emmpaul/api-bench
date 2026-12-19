import {
  Body,
  Controller,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { NodeResponse } from '@nestjs/platform-node';
import { z } from 'zod';
import { CoreProcedures } from '../database/core-procedures.js';
import { refusalFor } from '../http/outcome-refusal.js';
import { optionalDate } from '../http/validation.js';
import {
  CurrentSession,
  SessionGuard,
  type Session,
} from '../sessions/session.guard.js';

const bookingRequestSchema = z.object({ date: optionalDate });

@Controller('bookings')
@UseGuards(SessionGuard)
export class BookingsController {
  constructor(private readonly procedures: CoreProcedures) {}

  @Post()
  async create(
    @CurrentSession() session: Session,
    @Body({ schema: bookingRequestSchema })
    body: z.infer<typeof bookingRequestSchema>,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    const booking = await this.procedures.bookVoucher(session.token, body.date);
    if (booking.outcome !== 'booked' && booking.outcome !== 'replay') {
      throw refusalFor(booking.outcome);
    }
    if (booking.outcome === 'replay') {
      response.status(HttpStatus.OK);
    }
    return {
      number: booking.booking_number,
      supplierCode: booking.supplier_code,
      date: booking.on_date,
    };
  }
}
