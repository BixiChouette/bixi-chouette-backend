import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BronzeTrip, BronzeTripSchema } from '../schemas/bronze-trip.schema';
import { ObservationsService } from './observations.service';
import { ObservationsController } from './observations.controller';
import { SilverTrip, SilverTripSchema } from 'src/schemas/silver-trip.schema';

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
