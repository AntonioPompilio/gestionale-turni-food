// validate_seed.js
const { PrismaClient } = require('@prisma/client')
const fs = require('fs')
const prisma = new PrismaClient()

async function main() {
    let output = '--- Validation Check ---\n'
    const reparti = await prisma.reparto.count()
    const users = await prisma.utente.count()
    const qual = await prisma.qualifica.count()
    const fasce = await prisma.fasciaReparto.count()
    const att = await prisma.attivita.count()

    output += `Reparti: ${reparti}\n`
    output += `Utenti: ${users}\n`
    output += `Qualifiche: ${qual}\n`
    output += `Fasce: ${fasce}\n`
    output += `Attivita: ${att}\n`

    const bar = await prisma.reparto.findUnique({ where: { nome: 'Bar' } })
    if (bar) {
        const barUsers = await prisma.livelloRepartoDipendente.count({ where: { idReparto: bar.idReparto } })
        output += `Staff assigned to Bar: ${barUsers}\n`
    }

    fs.writeFileSync('validation_result.txt', output)
    console.log(output)
}

main()
    .then(async () => {
        await prisma.$disconnect()
    })
    .catch(async (e) => {
        console.error(e)
        await prisma.$disconnect()
        process.exit(1)
    })
