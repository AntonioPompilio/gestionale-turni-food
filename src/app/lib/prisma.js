//questo file serve per Creare UNA SOLA istanza di PrismaClient ed
//  evitarne la ricreazione continua, che causerebbe troppe connessioni al database e possibili crash.
import { PrismaClient } from '@prisma/client';

const prisma = global.prisma || new PrismaClient();

if (process.env.NODE_ENV === 'development') global.prisma = prisma;

export default prisma;