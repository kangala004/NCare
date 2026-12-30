import {
  ArrowLeft,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  buildPartnerTelUrl,
  buildPartnerWhatsAppUrl,
  formatRegionName,
  formatTime12h,
  getPartnerTypeLabel,
  getWeekDayLabel,
  isPartnerOpenNow,
} from '../../data/partnerLocations';
import type { Language, PartnerRecord } from '../../types';

interface PartnerDetailsScreenProps {
  partner: PartnerRecord;
  language: Language;
  distanceKm?: number | null;
  onBack: () => void;
}

export function PartnerDetailsScreen({
  partner,
  language,
  distanceKm,
  onBack,
}: PartnerDetailsScreenProps) {
  const te = language === 'te';
  const openNow = isPartnerOpenNow(partner);
  const typeLabel = getPartnerTypeLabel(partner.partnerType, language);
  const waMsg = te
    ? `నమస్కారం ${partner.shopName}, నేను KodiMitra యాప్ ద్వారా సంప్రదిస్తున్నాను.`
    : `Hello ${partner.shopName}, I found your listing on KodiMitra.`;

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#EAE0C8] bg-white px-3 text-sm font-bold text-[#0B4D2E] shadow-xs"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{te ? 'వెనుకకు' : 'Back'}</span>
        </button>

        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-extrabold text-[#0B4D2E]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{te ? 'ధృవీకరించిన భాగస్వామి' : 'Verified Partner'}</span>
        </span>
      </div>

      {/* Shop Photo & Owner Avatar */}
      <div className="relative overflow-hidden rounded-[22px] border border-[#EAE0C8] bg-white shadow-sm">
        <div className="aspect-[16/10] w-full bg-[#F5EFE0]">
          {partner.shopPhoto ? (
            <img
              src={partner.shopPhoto}
              alt={partner.shopName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm font-bold text-[#4B5C50]">
              {partner.shopName}
            </div>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-start gap-3">
            {partner.profilePhoto && (
              <img
                src={partner.profilePhoto}
                alt={partner.ownerName}
                className="h-14 w-14 shrink-0 rounded-full border-2 border-[#0B4D2E]/20 object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#0B4D2E] px-2.5 py-0.5 text-[10.5px] font-extrabold text-white">
                  {typeLabel}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                    openNow
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                  }`}
                >
                  {openNow
                    ? te ? 'ఇప్పుడు తెరిచి ఉంది' : 'Open Now'
                    : te ? 'మూసి ఉంది' : 'Closed'}
                </span>
                {typeof partner.ratingAvg === 'number' && partner.ratingAvg > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10.5px] font-extrabold text-[#F97316]">
                    <Star className="h-3 w-3 fill-[#F97316]" />
                    <span>{partner.ratingAvg.toFixed(1)}</span>
                  </span>
                )}
              </div>

              <h1 className="mt-1.5 text-[20px] font-extrabold leading-tight text-[#0B4D2E]">
                {partner.shopName}
              </h1>
              <p className="text-xs font-bold text-[#4B5C50]">
                {te ? 'యజమాని: ' : 'Owner: '}
                {partner.ownerName}
              </p>
            </div>
          </div>

          {/* Primary Actions: Call, WhatsApp, Directions */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <a
              href={buildPartnerTelUrl(partner.mobile)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0B4D2E] text-xs font-extrabold text-white shadow-xs"
            >
              <Phone className="h-4 w-4" />
              <span>{te ? 'కాల్' : 'Call'}</span>
            </a>
            <a
              href={buildPartnerWhatsAppUrl(partner.whatsapp, waMsg)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] text-xs font-extrabold text-white shadow-xs"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{te ? 'వాట్సాప్' : 'WhatsApp'}</span>
            </a>
            <a
              href={buildGoogleMapsDirectionsUrl(partner.gpsLat, partner.gpsLng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F97316] text-xs font-extrabold text-white shadow-xs"
            >
              <Navigation className="h-4 w-4" />
              <span>{te ? 'దిశలు' : 'Directions'}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Location & Timings Card */}
      <section className="space-y-3 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
        <h2 className="text-sm font-extrabold text-[#0B4D2E]">
          {te ? 'చిరునామా మరియు సమయాలు' : 'Address and Timings'}
        </h2>

        <div className="flex items-start gap-2.5 text-xs font-semibold text-[#1A1F1C]">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
          <div className="space-y-0.5">
            <p className="font-bold text-[#0B4D2E]">{partner.fullAddress}</p>
            <p className="text-[#4B5C50]">
              {partner.village}, {formatRegionName(partner.mandal)},{' '}
              {formatRegionName(partner.district)}, {partner.state} - {partner.pincode}
            </p>
            {typeof distanceKm === 'number' && (
              <p className="font-extrabold text-[#F97316]">
                {te
                  ? `మీ నుండి దూరం: ${distanceKm} కి.మీ`
                  : `Distance from you: ${distanceKm} km`}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5 border-t border-[#F2E9D2] pt-3 text-xs font-semibold text-[#1A1F1C]">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0B4D2E]" />
          <div className="space-y-0.5">
            <p className="font-bold text-[#0B4D2E]">
              {formatTime12h(partner.openingTime)} - {formatTime12h(partner.closingTime)}
            </p>
            <p className="text-[#4B5C50]">
              {te ? 'వారపు సెలవు: ' : 'Weekly Holiday: '}
              {getWeekDayLabel(partner.weeklyHoliday, language)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-[#F2E9D2] pt-3 text-xs font-semibold text-[#1A1F1C]">
          <Truck className="h-4 w-4 shrink-0 text-[#F97316]" />
          <p className="font-bold text-[#0B4D2E]">
            {partner.partnerType === 'vet_doctor'
              ? te
                ? `ఇంటి సందర్శన: ${partner.homeServiceAvailable ? 'అందుబాటులో ఉంది' : 'లేదు'}`
                : `Home Visit: ${partner.homeServiceAvailable ? 'Available' : 'Not Available'}`
              : te
                ? `హోమ్ డెలివరీ: ${partner.homeServiceAvailable ? 'అందుబాటులో ఉంది' : 'లేదు'}`
                : `Home Delivery: ${partner.homeServiceAvailable ? 'Available' : 'Not Available'}`}
          </p>
        </div>
      </section>

      {/* Type-Specific Services / Details */}
      <section className="space-y-2.5 rounded-[20px] border border-[#EAE0C8] bg-white p-4 shadow-xs">
        <h2 className="text-sm font-extrabold text-[#0B4D2E]">
          {te ? 'సేవలు మరియు వివరాలు' : 'Services and Details'}
        </h2>

        {partner.partnerType === 'medical_store' && partner.medicalDetails && (
          <div className="space-y-2 text-xs font-semibold text-[#1A1F1C]">
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'అందుబాటులో ఉన్న మందులు: ' : 'Medicines Available: '}
              </span>
              {partner.medicalDetails.medicinesAvailable}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'టీకాలు: ' : 'Vaccines Available: '}
              </span>
              {partner.medicalDetails.vaccinesAvailable
                ? te ? 'అవును' : 'Yes'
                : te ? 'కాదు' : 'No'}
            </p>
          </div>
        )}

        {partner.partnerType === 'vet_doctor' && partner.vetDetails && (
          <div className="space-y-2 text-xs font-semibold text-[#1A1F1C]">
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'విద్యార్హత: ' : 'Qualification: '}
              </span>
              {partner.vetDetails.qualification}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'అనుభవం: ' : 'Experience: '}
              </span>
              {partner.vetDetails.experienceYears} {te ? 'సంవత్సరాలు' : 'years'}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'సంప్రదింపు రుసుము: ' : 'Consultation Fee: '}
              </span>
              ₹{partner.vetDetails.consultationFee}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'చికిత్స చేసే జంతువులు: ' : 'Animals Treated: '}
              </span>
              {partner.vetDetails.animalsTreated}
            </p>
          </div>
        )}

        {partner.partnerType === 'feed_shop' && partner.feedDetails && (
          <div className="space-y-2 text-xs font-semibold text-[#1A1F1C]">
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'దాణా బ్రాండ్లు: ' : 'Feed Brands: '}
              </span>
              {partner.feedDetails.feedBrands}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'డెలివరీ ప్రాంతం: ' : 'Delivery Area: '}
              </span>
              {partner.feedDetails.deliveryArea}
            </p>
          </div>
        )}

        {partner.partnerType === 'hatchery' && partner.hatcheryDetails && (
          <div className="space-y-2 text-xs font-semibold text-[#1A1F1C]">
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'అందుబాటులో ఉన్న జాతులు: ' : 'Breeds Available: '}
              </span>
              {partner.hatcheryDetails.breedsAvailable}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'కోడిపిల్లలు: ' : 'Chicks Available: '}
              </span>
              {partner.hatcheryDetails.chicksAvailable}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'గుడ్ల సామర్థ్యం: ' : 'Egg Capacity: '}
              </span>
              {partner.hatcheryDetails.eggCapacity.toLocaleString('en-IN')}
            </p>
            <p>
              <span className="font-extrabold text-[#0B4D2E]">
                {te ? 'ముందస్తు బుకింగ్: ' : 'Advance Booking: '}
              </span>
              {partner.hatcheryDetails.advanceBooking
                ? te ? 'అవును' : 'Yes'
                : te ? 'కాదు' : 'No'}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
