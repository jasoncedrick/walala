import { prisma } from "../server.js"
export async function createQuote(req, res) {
  const { id } = req.params
  const { amount, details } = req.body

  const booking = await prisma.booking.findUnique({
    where: { id: parseInt(id) },
  })

  if (!booking) {
    return res.status(404).json({ message: "Booking not found" })
  }

  if (!amount || isNaN(parseFloat(amount))) {
    return res.status(400).json({ message: "Invalid or missing amount" })
  }

  // Provide a default details string if not supplied
  const detailsText = details || `Quote for booking #${id} - ${booking.service?.name || booking.pack?.name || 'Package'}`

  const quote = await prisma.quote.create({
    data: {
      bookingId: parseInt(id),
      total: parseFloat(amount),
      customerId: booking.customerId,
      details: detailsText,
    },
  })

  res.status(200).json({ message: "Quote created successfully", data: quote })
}

export async function acceptQuote(req, res) {
  const { id } = req.params

  const quote = await prisma.quote.findUnique({
    where: { id: parseInt(id) },
  })

  if (!quote) {
    return res.status(404).json({ message: "Quote not found" })
  }

  const acceptQuote = await prisma.quote.update({
    where: { id: parseInt(id) },
    data: { status: "APPROVED" },
  })

  const billing = await prisma.billing.create({
    data: {
      quoteId: parseInt(id),
      total: quote.total,
    },
  })

  res.status(200).json({ message: "Quote accepted successfully" })
}

export async function deleteQuote(req, res) {
  const { id } = req.params

  const quote = await prisma.quote.findUnique({
    where: { id: parseInt(id) },
  })

  if (!quote) {
    return res.status(404).json({ message: "Quote not found" })
  }

  const deleteQuote = await prisma.quote.delete({
    where: { id: parseInt(id) },
  })

  res.status(200).json({ message: "Quote deleted successfully" })
}