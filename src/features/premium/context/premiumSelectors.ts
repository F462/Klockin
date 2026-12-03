import type {RootState} from 'src/features/data/context/store';
import type {PremiumState} from '../types';

const selectPremium = (state: RootState): PremiumState => state.premium;

export const selectPremiumAvailable = (state: RootState): boolean =>
	selectPremium(state).available;

export const selectPremiumUnlocked = (state: RootState): boolean =>
	selectPremium(state).unlocked;

export const selectPremiumChecking = (state: RootState): boolean =>
	selectPremium(state).checking;

export const selectPremiumPurchasing = (state: RootState): boolean =>
	selectPremium(state).purchasing;

export const selectPremiumError = (state: RootState): string | null =>
	selectPremium(state).error;
