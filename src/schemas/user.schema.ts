import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

/**
 * Définir la structure des documents utilisateurs avec les champs suivants :
 * _id : identifiant unique MongoDB (ObjectId).
 * email : adresse courriel de l'utilisateur.
 * password : mot de passe haché avec bcrypt.
 * isAdmin : booléen indiquant si l'utilisateur est administrateur (true ou false).
 * isActive : indique si le compte est actif.
 * createdAt : date de création du compte.
 * updatedAt : date de dernière modification.
 */

@Schema({ collection: 'users', timestamps: true })
export class User {
    @Prop({ required: true, unique: true, lowercase: true })
    email!: string;

    @Prop({ required: true })
    password!: string;

    @Prop({ type: Boolean, default: false })
    isAdmin!: boolean;

    @Prop({ type: Boolean, default: true })
    isActive!: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);