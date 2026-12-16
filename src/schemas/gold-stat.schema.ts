import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes } from 'mongoose';

@Schema({ collection: 'gold_stats' })
export class GoldStat {
  // Nom de la statistique (ex: top_arrondissements, kpi_global)
  @Prop({ required: true })
  category!: string;

  // Periode de la statistique ("all" pour tout ou "AAAA-MM" pour un mois)
  @Prop({ default: 'all' })
  period!: string;

  // Donnees calculees par le script Python
  @Prop({ type: SchemaTypes.Mixed, required: true })
  value!: Record<string, number>;

  // Date de la derniere mise a jour de la couche Gold
  @Prop({ type: Date, default: Date.now })
  updated_at?: Date;
}

export const GoldStatSchema = SchemaFactory.createForClass(GoldStat);

// Index demande pour chercher vite une statistique par categorie et periode
GoldStatSchema.index({ category: 1, period: 1 }, { unique: true });
