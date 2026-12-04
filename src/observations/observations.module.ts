import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SilverTrip, SilverTripSchema } from 'src/schemas/silver-trip.schema';
import { BronzeTrip, BronzeTripSchema } from '../schemas/bronze-trip.schema';
import { ObservationsController } from './observations.controller';
import { ObservationsService } from './observations.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: BronzeTrip.name,
        schema: BronzeTripSchema,
        collection: 'bronze_trips',
      },
      {
        name: SilverTrip.name,
        schema: SilverTripSchema,
        collection: 'silver_trips',
      },
    ]),
  ],
  providers: [ObservationsService],
  exports: [ObservationsService],
  controllers: [ObservationsController],
})
export class ObservationsModule { }
