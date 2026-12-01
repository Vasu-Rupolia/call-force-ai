<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $admins = [
            [
                'name' => 'Super Admin',
                'email' => 'admin@callforceai.test',
                'password' => 'Admin@123456',
                'role' => 'super_admin',
            ],
            [
                'name' => 'Finance Admin',
                'email' => 'finance@callforceai.test',
                'password' => 'Finance@123456',
                'role' => 'finance',
            ],
            [
                'name' => 'Support Admin',
                'email' => 'support@callforceai.test',
                'password' => 'Support@123456',
                'role' => 'support',
            ],
        ];

        foreach ($admins as $admin) {
            User::updateOrCreate(
                ['email' => $admin['email']],
                [
                    'name' => $admin['name'],
                    'password' => Hash::make($admin['password']),
                    'role' => $admin['role'],
                ]
            );
        }
    }
}