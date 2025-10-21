import React, { useState } from 'react'
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { useLoaderData, useNavigate } from "react-router-dom";
import axiosClient from "@/axiosClient";
import { toast } from "react-toastify";
import { formatCurrency } from "@/lib/formatter";

export async function loader() {
    const cars = await axiosClient.get("/cars/my-cars");
    const services = await axiosClient.get("/services");
    return { cars: cars.data, services: services.data };
}

export default function BookAService() {
    const { cars, services } = useLoaderData();
    const [date, setDate] = useState();
    const [selectedCar, setSelectedCar] = useState(null);
    const [selectedServices, setSelectedServices] = useState([]);
    const [time, setTime] = useState("");
    const navigate = useNavigate();

    const handleServiceSelection = (service) => {
        setSelectedServices((prev) =>
            prev.find((s) => s.id === service.id)
                ? prev.filter((s) => s.id !== service.id)
                : [...prev, service]
        );
    };

    const [timeError, setTimeError] = useState("")

    const validateTime = (dateObj, timeStr) => {
        if (!timeStr) return { ok: false, message: "Please select a time" }
        const [hours, minutes] = timeStr.split(":").map((v) => parseInt(v, 10))
        if (isNaN(hours)) return { ok: false, message: "Invalid time" }
        // check bounds
        if (hours < 8) return { ok: false, message: "Bookings start at 8:00 AM" }
        if (hours > 17) return { ok: false, message: "Bookings must end by 5:00 PM" }
        if (hours === 17 && minutes > 0) return { ok: false, message: "Bookings must end by 5:00 PM" }

        // if date provided, check not in past
        if (dateObj) {
            const sched = new Date(dateObj)
            sched.setHours(hours, minutes, 0, 0)
            if (sched < new Date()) return { ok: false, message: "Cannot book in the past" }
        }
        return { ok: true }
    }

    const total = selectedServices.reduce((acc, service) => acc + parseFloat(service.cost), 0);

    const isValidSchedule = (scheduledDateTime) => {
        const now = new Date()
        if (scheduledDateTime < now) return { ok: false, message: "Cannot book in the past" }

        const hours = scheduledDateTime.getHours()
        const minutes = scheduledDateTime.getMinutes()

        // Allow bookings from 8:00 up to 17:00 (inclusive only at 17:00:00)
        if (hours < 8) return { ok: false, message: "Bookings start at 8:00 AM" }
        if (hours > 17) return { ok: false, message: "Bookings must end by 5:00 PM" }
        if (hours === 17 && minutes > 0) return { ok: false, message: "Bookings must end by 5:00 PM" }

        return { ok: true }
    }

    const handleBookNow = async () => {
        if (!selectedCar || !date || selectedServices.length === 0 || !time) {
            toast.error("Please fill in all fields and select at least one service.");
            return;
        }

        const [hours, minutes] = time.split(':');
        const scheduledDateTime = new Date(date);
        scheduledDateTime.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);

        const validation = isValidSchedule(scheduledDateTime)
        if (!validation.ok) {
            toast.error(validation.message)
            return
        }

        try {
            const bookingData = {
                carId: parseInt(selectedCar),
                serviceIds: selectedServices.map(s => s.id),
                scheduledAt: scheduledDateTime.toISOString(),
            };
            await axiosClient.post("/bookings", bookingData);
            toast.success("Booking created successfully!");
            navigate("/customer");
        } catch (error) {
            toast.error(`Failed to create booking: ${error.response?.data?.message || error.message}`);
        }
    };

    return (
        <main className="flex-1 p-10 border-t bg-gray-100/50 flex gap-10">
            <div className="w-2/3">
                <h1 className="text-2xl font-bold mb-5">Book a Service</h1>
                <div className="space-y-5">
                    <div>
                        <label className="font-bold">Select Your Car</label>
                        <Select onValueChange={setSelectedCar}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a car..." />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectLabel>Your Cars</SelectLabel>
                                    {cars.data.map((car) => (
                                        <SelectItem key={car.id} value={car.id}>
                                            {car.brand} {car.model} ({car.plateNo})
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex gap-5">
                        <div className="w-1/2">
                            <label className="font-bold">Date</label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"outline"}
                                        className={cn(
                                            "w-full justify-start text-left font-normal",
                                            !date && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {date ? format(date, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                            <Calendar
                                                mode="single"
                                                selected={date}
                                                onSelect={setDate}
                                                initialFocus
                                                disabled={(d) => {
                                                    const today = new Date()
                                                    today.setHours(0,0,0,0)
                                                    const dd = new Date(d)
                                                    dd.setHours(0,0,0,0)
                                                    return dd < today
                                                }}
                                            />
                                        </PopoverContent>
                            </Popover>
                        </div>
                        <div className="w-1/2">
                            <label className="font-bold">Time</label>
                            <Input type="time" min="08:00" max="17:00" value={time} onChange={(e) => {
                                const val = e.target.value
                                setTime(val)
                                const res = validateTime(date, val)
                                setTimeError(res.ok ? "" : res.message)
                            }} />
                            {timeError && <p className="text-sm text-red-600 mt-1">{timeError}</p>}
                        </div>
                    </div>
                    <div>
                        <h2 className="text-xl font-bold mt-5">Services</h2>
                        <div className="grid grid-cols-3 gap-4 mt-2">
                            {services.data.map((service) => (
                                <Card
                                    key={service.id}
                                    onClick={() => handleServiceSelection(service)}
                                    className={`cursor-pointer ${selectedServices.find((s) => s.id === service.id) ? "border-blue-500 border-2" : ""
                                        }`}
                                >
                                    <CardHeader>
                                        <CardTitle>{service.name}</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <p>{service.description}</p>
                                        <p className="font-bold">{formatCurrency(Number(service.cost ?? service.price ?? 0))}</p>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            <div className="w-1/3">
                <Card>
                    <CardHeader>
                        <CardTitle>Booking Summary</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <h3 className="font-bold">Selected Services/Packages:</h3>
                            {selectedServices.length > 0 ? (
                                <ul>
                                    {selectedServices.map((s) => (
                                        <li key={s.id}>{s.name}</li>
                                    ))}
                                </ul>
                            ) : (
                                <p>No items selected.</p>
                            )}
                        </div>
                        <Separator />
                        <div>
                            <h3 className="font-bold">Date & Time:</h3>
                            <p>{date ? format(date, "PPP") : "Not set"} @ {time || "Not set"}</p>
                        </div>
                        <Separator />
                        <div>
                            <h3 className="font-bold">Total:</h3>
                            <p className="text-2xl font-bold">₱{total.toFixed(2)}</p>
                        </div>
                        <Button className="w-full" onClick={handleBookNow}>Book Now</Button>
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
