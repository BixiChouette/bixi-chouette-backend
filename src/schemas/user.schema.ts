import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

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