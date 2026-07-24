import Baby from '@lucide/svelte/icons/baby';
import Banknote from '@lucide/svelte/icons/banknote';
import BookOpen from '@lucide/svelte/icons/book-open';
import Briefcase from '@lucide/svelte/icons/briefcase';
import CarFront from '@lucide/svelte/icons/car-front';
import CircleDashed from '@lucide/svelte/icons/circle-dashed';
import Coffee from '@lucide/svelte/icons/coffee';
import CreditCard from '@lucide/svelte/icons/credit-card';
import Dog from '@lucide/svelte/icons/dog';
import DollarSign from '@lucide/svelte/icons/dollar-sign';
import Dumbbell from '@lucide/svelte/icons/dumbbell';
import Film from '@lucide/svelte/icons/film';
import Fuel from '@lucide/svelte/icons/fuel';
import Gamepad2 from '@lucide/svelte/icons/gamepad-2';
import Gift from '@lucide/svelte/icons/gift';
import GraduationCap from '@lucide/svelte/icons/graduation-cap';
import HeartPulse from '@lucide/svelte/icons/heart-pulse';
import Home from '@lucide/svelte/icons/house';
import Landmark from '@lucide/svelte/icons/landmark';
import Music from '@lucide/svelte/icons/music';
import PiggyBank from '@lucide/svelte/icons/piggy-bank';
import Pill from '@lucide/svelte/icons/pill';
import Plane from '@lucide/svelte/icons/plane';
import Receipt from '@lucide/svelte/icons/receipt';
import Scissors from '@lucide/svelte/icons/scissors';
import Shirt from '@lucide/svelte/icons/shirt';
import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
import Smartphone from '@lucide/svelte/icons/smartphone';
import TrendingUp from '@lucide/svelte/icons/trending-up';
import Tv from '@lucide/svelte/icons/tv';
import Utensils from '@lucide/svelte/icons/utensils';
import Wifi from '@lucide/svelte/icons/wifi';
import Wrench from '@lucide/svelte/icons/wrench';

export const CATEGORY_ICONS = {
	CircleDashed,
	ShoppingCart,
	Home,
	CarFront,
	Utensils,
	Wifi,
	DollarSign,
	Briefcase,
	HeartPulse,
	Film,
	Coffee,
	CreditCard,
	Landmark,
	Gift,
	Plane,
	GraduationCap,
	Dumbbell,
	Fuel,
	Smartphone,
	PiggyBank,
	TrendingUp,
	Banknote,
	Receipt,
	Shirt,
	Gamepad2,
	Music,
	BookOpen,
	Scissors,
	Wrench,
	Pill,
	Baby,
	Dog,
	Tv
} as const;

export type CategoryIconName = keyof typeof CATEGORY_ICONS;
