export type UserIntent = "have_room" | "need_room" | "find_roommate";

export type FoodPreference = "vegetarian" | "non_vegetarian" | "vegan" | "no_preference";

export type SmokingPreference = "non_smoker" | "smoker" | "outdoor_only" | "no_preference";

export type SleepSchedule = "early_bird" | "night_owl" | "flexible";

export type CleanlinessLevel = "very_clean" | "clean" | "moderate" | "relaxed";

export type SocialLifestyle = "homebody" | "social" | "moderate" | "varies";

export type PetsPreference = "has_pets" | "loves_pets" | "no_pets" | "no_preference";

export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  age: number | null;
  occupation: string | null;
  bio: string | null;
  intent: UserIntent | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  budget_min: number | null;
  budget_max: number | null;
  preferred_locations: string[];
  move_in_date: string | null;
  food_preference: FoodPreference;
  smoking_preference: SmokingPreference;
  sleep_schedule: SleepSchedule;
  cleanliness: CleanlinessLevel;
  social_lifestyle: SocialLifestyle;
  pets: PetsPreference;
  work_from_home: boolean;
  created_at: string;
  updated_at: string;
}

export interface Listing {
  id: string;
  user_id: string;
  title: string;
  description: string;
  rent: number;
  deposit: number;
  location: string;
  area: string | null;
  room_type: "private" | "shared" | "entire_flat";
  total_occupants: number;
  available_from: string;
  furnished: "furnished" | "semi_furnished" | "unfurnished";
  amenities: string[];
  preferred_food: FoodPreference | null;
  preferred_smoking: SmokingPreference | null;
  status: "active" | "paused" | "deleted";
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  listing_photos?: ListingPhoto[];
}

export interface ListingPhoto {
  id: string;
  listing_id: string;
  url: string;
  storage_path?: string;
  order: number;
  created_at: string;
}

export interface Match {
  id: string;
  user1_id: string;
  user2_id: string;
  created_at: string;
  profiles?: Profile;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  profiles?: Profile;
}

export interface Conversation {
  id: string;
  match_id: string;
  created_at: string;
  messages?: Message[];
}

export interface SavedListing {
  id: string;
  user_id: string;
  listing_id: string;
  created_at: string;
  listings?: Listing;
}

export interface Swipe {
  id: string;
  swiper_id: string;
  swiped_id: string;
  direction: "like" | "pass";
  created_at: string;
}

export interface CompatibilityScore {
  total: number;
  breakdown: {
    budget: number;
    location: number;
    food: number;
    smoking: number;
    moveInDate: number;
    lifestyle: number;
  };
  profile: Profile;
  preferences: UserPreferences;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  data: Record<string, unknown> | null;
  read: boolean;
  created_at: string;
}

export interface UserBlock {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
}

export type ReportType = "user" | "listing" | "message";
