export const OFFICE_ADDRESS = 'Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida'

export interface DefaultOfficeContact {
  id: string
  full_name: string
  phones: readonly string[]
  email: string
}

/**
 * Verified founding partner contacts used as fallback when a property has no assigned partner.
 */
export const DEFAULT_OFFICE_CONTACTS: readonly DefaultOfficeContact[] = [
  {
    id: 'office-rahul',
    full_name: 'Rahul Kumar',
    phones: ['7903450833'],
    email: 'rahuljumar@gmail.com',
  },
  {
    id: 'office-naresh',
    full_name: 'Naresh Kumar',
    phones: ['7838683434'],
    email: 'nareshkumareldeco@gmail.com',
  },
  {
    id: 'office-sanjay',
    full_name: 'Sanjay Singh',
    phones: ['9899009222', '9899668626'],
    email: 'spsanjaygaur@gmail.com',
  },
] as const
