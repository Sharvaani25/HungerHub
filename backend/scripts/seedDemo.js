import bcrypt from 'bcrypt';
import { fileURLToPath } from 'url';
import path from 'path';
import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import userModel from '../models/userModel.js';
import vendorModel from '../models/vendorModel.js';
import foodModel from '../models/foodModel.js';
import couponModel from '../models/couponModel.js';
import orderModel from '../models/orderModel.js';

export async function seedDemoData() {
    const existingFoodCount = await foodModel.countDocuments();
    if (existingFoodCount > 0) {
        return { seeded: false, reason: 'Database already populated' };
    }

    const salt = await bcrypt.genSalt(10);
    const defaultPasswordHash = await bcrypt.hash('Password123!', salt);

    const ensureUser = async (name, email, role) => {
        let user = await userModel.findOne({ email });
        if (!user) {
            user = await userModel.create({ name, email, password: defaultPasswordHash, role });
        }
        return user;
    };

    const customer = await ensureUser('Aarav Sharma', 'customer@hungerhub.dev', 'user');
    const vendorOwner1 = await ensureUser('Priya Nair', 'vendor@hungerhub.dev', 'vendor');
    const vendorOwner2 = await ensureUser('Rohan Mehta', 'bistro@hungerhub.dev', 'vendor');
    const deliveryUser = await ensureUser('Vikram Singh', 'delivery@hungerhub.dev', 'delivery');
    await ensureUser('Platform Admin', 'admin@hungerhub.dev', 'admin');

    if ((customer.savedAddresses || []).length === 0) {
        customer.savedAddresses = [{
            label: 'Home',
            firstName: 'Aarav',
            lastName: 'Sharma',
            email: customer.email,
            street: '14 Indiranagar 100ft Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            zipcode: '560038',
            country: 'India',
            phone: '+91 9876543210',
            lat: 12.9784,
            lng: 77.6408
        }];
        await customer.save();
    }

    let vendor1 = await vendorModel.findOne({ ownerId: String(vendorOwner1._id) });
    if (!vendor1) {
        vendor1 = await vendorModel.create({
            name: 'Spice Route Kitchen',
            ownerId: String(vendorOwner1._id),
            phone: '+91 8041234567',
            cuisine: 'Indian & Global',
            openingHours: '09:00 - 23:00',
            prepTimeMinutes: 25,
            isOpen: true,
            isApproved: true,
            address: {
                line1: '42 MG Road',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560001',
                lat: 12.9716,
                lng: 77.5946
            },
            deliveryBoys: [String(deliveryUser._id)]
        });
    }

    let vendor2 = await vendorModel.findOne({ ownerId: String(vendorOwner2._id) });
    if (!vendor2) {
        vendor2 = await vendorModel.create({
            name: 'Green Bowl Bistro',
            ownerId: String(vendorOwner2._id),
            phone: '+91 8049876543',
            cuisine: 'Healthy Bowls & Bakery',
            openingHours: '08:00 - 22:00',
            prepTimeMinutes: 20,
            isOpen: true,
            isApproved: true,
            address: {
                line1: '18 Church Street',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560001',
                lat: 12.9752,
                lng: 77.6045
            },
            deliveryBoys: [String(deliveryUser._id)]
        });
    }

    const demoFoods = [
        {
            name: 'Greek Salad',
            description: 'Crisp cucumbers, cherry tomatoes, Kalamata olives, and feta cheese tossed in oregano vinaigrette.',
            price: 220,
            image: 'food_1.png',
            category: 'Salad',
            dietary: 'veg',
            prepTime: 15,
            averageRating: 4.7,
            ratingCount: 38,
            variants: [{ name: 'Regular', priceDelta: 0 }, { name: 'Large Bowl', priceDelta: 80 }],
            vendorId: String(vendor2._id)
        },
        {
            name: 'Veg Salad',
            description: 'Seasonal garden greens with roasted chickpeas, avocado slices, and lemon herb dressing.',
            price: 190,
            image: 'food_2.png',
            category: 'Salad',
            dietary: 'vegan',
            prepTime: 12,
            averageRating: 4.5,
            ratingCount: 24,
            variants: [{ name: 'Regular', priceDelta: 0 }, { name: 'Protein Add-on', priceDelta: 60 }],
            vendorId: String(vendor2._id)
        },
        {
            name: 'Chicken Salad',
            description: 'Char-grilled herb chicken breast over baby spinach, corn, and honey mustard glaze.',
            price: 270,
            image: 'food_4.png',
            category: 'Salad',
            dietary: 'non-veg',
            prepTime: 18,
            averageRating: 4.8,
            ratingCount: 41,
            variants: [{ name: 'Regular', priceDelta: 0 }, { name: 'Double Chicken', priceDelta: 90 }],
            vendorId: String(vendor1._id)
        },
        {
            name: 'Lasagna Rolls',
            description: 'Baked pasta rolls stuffed with spiced ricotta, spinach, and slow-simmered marinara.',
            price: 240,
            image: 'food_5.png',
            category: 'Rolls',
            dietary: 'veg',
            prepTime: 22,
            averageRating: 4.6,
            ratingCount: 19,
            variants: [{ name: '2 Pieces', priceDelta: 0 }, { name: '4 Pieces', priceDelta: 140 }],
            vendorId: String(vendor1._id)
        },
        {
            name: 'Peri Peri Rolls',
            description: 'Flaky paratha wrap loaded with smoky peri-peri spiced fillings and garlic aioli.',
            price: 210,
            image: 'food_6.png',
            category: 'Rolls',
            dietary: 'non-veg',
            prepTime: 18,
            averageRating: 4.7,
            ratingCount: 52,
            variants: [{ name: 'Single Roll', priceDelta: 0 }, { name: 'Combo + Dip', priceDelta: 50 }],
            vendorId: String(vendor1._id)
        },
        {
            name: 'Ripple Ice Cream',
            description: 'Creamy Madagascar vanilla churned with dark berry compote ribbons.',
            price: 150,
            image: 'food_9.png',
            category: 'Deserts',
            dietary: 'veg',
            prepTime: 10,
            averageRating: 4.8,
            ratingCount: 33,
            variants: [{ name: 'Single Scoop', priceDelta: 0 }, { name: 'Double Tub', priceDelta: 90 }],
            vendorId: String(vendor2._id)
        },
        {
            name: 'Grilled Sandwich',
            description: 'Sourdough toasted with caramelized onions, cheddar, bell peppers, and pesto.',
            price: 180,
            image: 'food_16.png',
            category: 'Sandwich',
            dietary: 'veg',
            prepTime: 15,
            averageRating: 4.4,
            ratingCount: 27,
            variants: [{ name: 'Classic', priceDelta: 0 }, { name: 'Extra Cheese', priceDelta: 40 }],
            vendorId: String(vendor2._id)
        },
        {
            name: 'Cup Cake',
            description: 'Moist Belgian chocolate sponge topped with whipped ganache frosting.',
            price: 120,
            image: 'food_17.png',
            category: 'Cake',
            dietary: 'veg',
            prepTime: 10,
            averageRating: 4.6,
            ratingCount: 21,
            variants: [{ name: 'Single', priceDelta: 0 }, { name: 'Box of 4', priceDelta: 280 }],
            vendorId: String(vendor2._id)
        },
        {
            name: 'Garlic Mushroom',
            description: 'Button mushrooms seared in roasted garlic butter, thyme, and cracked black pepper.',
            price: 230,
            image: 'food_21.png',
            category: 'Pure Veg',
            dietary: 'vegan',
            prepTime: 18,
            averageRating: 4.5,
            ratingCount: 16,
            variants: [{ name: 'Half Portion', priceDelta: 0 }, { name: 'Full Portion', priceDelta: 110 }],
            vendorId: String(vendor1._id)
        },
        {
            name: 'Mix Veg Pulao',
            description: 'Fragrant basmati rice cooked with whole spices, saffron, green peas, and roasted cashews.',
            price: 250,
            image: 'food_24.png',
            category: 'Pure Veg',
            dietary: 'veg',
            prepTime: 22,
            averageRating: 4.6,
            ratingCount: 29,
            variants: [{ name: 'Regular', priceDelta: 0 }, { name: 'Family Pack', priceDelta: 160 }],
            vendorId: String(vendor1._id)
        },
        {
            name: 'Cheese Pasta',
            description: 'Penne tossed in velvety four-cheese sauce, sweet corn, and toasted garlic bread.',
            price: 260,
            image: 'food_25.png',
            category: 'Pasta',
            dietary: 'veg',
            prepTime: 20,
            averageRating: 4.7,
            ratingCount: 44,
            variants: [{ name: 'Regular', priceDelta: 0 }, { name: 'Baked Extra Cheese', priceDelta: 70 }],
            vendorId: String(vendor1._id)
        },
        {
            name: 'Veg Noodles',
            description: 'Wok-tossed Hakka noodles with crunchy julienned veggies, scallions, and soy-garlic glaze.',
            price: 200,
            image: 'food_31.png',
            category: 'Noodles',
            dietary: 'vegan',
            prepTime: 16,
            averageRating: 4.5,
            ratingCount: 35,
            variants: [{ name: 'Regular', priceDelta: 0 }, { name: 'Chilli Garlic', priceDelta: 30 }],
            vendorId: String(vendor1._id)
        }
    ];

    const createdFoods = await foodModel.insertMany(demoFoods);

    const demoCoupons = [
        { code: 'WELCOME10', description: '10% off up to ₹150 on orders above ₹200', discountType: 'percent', discountValue: 10, minOrder: 200, maxDiscount: 150, isActive: true },
        { code: 'HUNGER50', description: 'Flat ₹50 off on orders above ₹300', discountType: 'flat', discountValue: 50, minOrder: 300, maxDiscount: null, isActive: true },
        { code: 'SAVE20', description: '20% off up to ₹250 on orders above ₹500', discountType: 'percent', discountValue: 20, minOrder: 500, maxDiscount: 250, isActive: true }
    ];
    for (const c of demoCoupons) {
        await couponModel.updateOne({ code: c.code }, { $setOnInsert: c }, { upsert: true });
    }

    const existingOrders = await orderModel.countDocuments();
    if (existingOrders === 0 && createdFoods.length >= 2) {
        const sampleAddress = {
            firstName: 'Aarav',
            lastName: 'Sharma',
            email: customer.email,
            street: '14 Indiranagar 100ft Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            zipcode: '560038',
            country: 'India',
            phone: '+91 9876543210'
        };

        await orderModel.create([
            {
                userId: String(customer._id),
                items: [
                    { ...createdFoods[3].toObject(), quantity: 1 },
                    { ...createdFoods[10].toObject(), quantity: 1 }
                ],
                subtotal: 500,
                discount: 50,
                tax: 23,
                deliveryFee: 50,
                promoCode: 'WELCOME10',
                amount: 523,
                address: sampleAddress,
                notes: 'Ring the doorbell once',
                status: 'Delivered',
                claimedBy: String(deliveryUser._id),
                pickedAt: new Date(Date.now() - 3600 * 1000 * 2),
                deliveredAt: new Date(Date.now() - 3600 * 1000),
                deliveryOtp: '4821',
                paymentMethod: 'cod',
                payment: true,
                date: new Date(Date.now() - 3600 * 1000 * 3),
                statusHistory: [
                    { status: 'Food Processing', at: new Date(Date.now() - 3600 * 1000 * 3) },
                    { status: 'Ready for pickup', at: new Date(Date.now() - 3600 * 1000 * 2.5) },
                    { status: 'Picked up', at: new Date(Date.now() - 3600 * 1000 * 2) },
                    { status: 'Delivered', at: new Date(Date.now() - 3600 * 1000) }
                ]
            },
            {
                userId: String(customer._id),
                items: [{ ...createdFoods[4].toObject(), quantity: 2 }],
                subtotal: 420,
                discount: 0,
                tax: 21,
                deliveryFee: 50,
                amount: 491,
                address: sampleAddress,
                notes: 'Extra spicy dip on the side',
                status: 'Ready for pickup',
                deliveryOtp: '7394',
                paymentMethod: 'cod',
                payment: true,
                date: new Date(Date.now() - 600 * 1000),
                statusHistory: [
                    { status: 'Food Processing', at: new Date(Date.now() - 900 * 1000) },
                    { status: 'Ready for pickup', at: new Date(Date.now() - 600 * 1000) }
                ]
            }
        ]);
    }

    return { seeded: true, foods: createdFoods.length };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    dotenv.config({ path: path.join(__dirname, '..', '.env') });
    connectDB()
        .then(() => seedDemoData())
        .then((res) => {
            console.log('Seed result:', res);
            return disconnectDB();
        })
        .then(() => process.exit(0))
        .catch((err) => {
            console.error(err);
            process.exit(1);
        });
}
