/** Who is on the pharmacies' project, as its plan names them: an item can be given to one of them. */
export const people = ['Sami Oweis', 'Tariq Haddad', 'Reem Al Khateeb'].map((name, i) => ({ id: `person-${i}`, name, roleTitle: ['Developer', 'Tester', 'Product owner'][i]!, partyName: i === 2 ? 'Wadi Ghaim Pharmacies' : 'Bayan Digital', onProject: true }));
