<?php

namespace Database\Seeders;

use App\Models\Organization;
use Illuminate\Database\Seeder;

class OrganizationSeeder extends Seeder
{
    public function run(): void
    {
        $organizations = [
            'Acme Solutions',
            'TechNova Systems',
            'Bright Future Technologies',
            'Global Connect Pvt Ltd',
            'NextGen Software',
            'Apex Digital Services',
            'BlueSky Enterprises',
            'CloudMatrix Solutions',
            'PrimeTech Innovations',
            'SmartBridge Technologies',
            'Vertex Consulting',
            'Digital Wave Solutions',
            'Alpha Business Group',
            'Infinity Tech Labs',
            'GreenLeaf Industries',
            'UrbanEdge Solutions',
            'Pioneer Technologies',
            'Skyline Digital',
            'Quantum Systems',
            'NovaTech Enterprises',
            'Rapid Solutions India',
            'CoreLogic Technologies',
            'Visionary Ventures',
            'TechSphere Pvt Ltd',
            'FutureLink Systems',
            'Silverline Technologies',
            'Elite Business Solutions',
            'NexWave Technologies',
            'OmniTech Services',
            'Sunrise Enterprises',
            'DataBridge Solutions',
            'ProActive Technologies',
            'BluePeak Innovations',
            'Fusion Digital Labs',
            'MegaByte Systems',
            'TrustEdge Solutions',
            'Evergreen Technologies',
            'TechOrbit India',
            'SmartCore Enterprises',
            'Digital Horizon',
            'CloudFirst Solutions',
            'Velocity Technologies',
            'InnoWave Systems',
            'NextLevel Enterprises',
            'Pinnacle Digital',
            'TechCraft Solutions',
            'BrightPath Consulting',
            'GlobalEdge Technologies',
            'RapidCore Systems',
            'FutureWorks India',
        ];

        $contacts = [
            'Rahul Sharma',
            'Amit Verma',
            'Priya Singh',
            'Neha Gupta',
            'Rohit Jain',
            'Ankit Patel',
            'Sneha Mehta',
            'Vikram Joshi',
            'Pooja Agarwal',
            'Karan Malhotra',
        ];

        $cities = [
            'Indore, Madhya Pradesh',
            'Bhopal, Madhya Pradesh',
            'Mumbai, Maharashtra',
            'Pune, Maharashtra',
            'Bengaluru, Karnataka',
            'Hyderabad, Telangana',
            'Delhi, India',
            'Jaipur, Rajasthan',
            'Ahmedabad, Gujarat',
            'Chennai, Tamil Nadu',
        ];

        foreach ($organizations as $index => $name) {
            $number = $index + 1;

            Organization::updateOrCreate(
                [
                    'email' => sprintf(
                        'organization%03d@callforceai.test',
                        $number
                    ),
                ],
                [
                    'name' => $name,
                    'contact_person' => $contacts[$index % count($contacts)],
                    'phone' => '900000' . str_pad($number, 4, '0', STR_PAD_LEFT),
                    'status' => $number % 5 === 0
                        ? 'suspended'
                        : 'active',
                    'address' => $cities[$index % count($cities)],
                ]
            );
        }
    }
}